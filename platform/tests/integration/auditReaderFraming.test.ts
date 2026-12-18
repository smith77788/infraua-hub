import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, it } from 'bun:test';
import { AuditLog } from '../../core/audit/AuditLog';

const probe = `
  import { app } from './platform/api/server.ts';
  import { AuditLog } from './platform/core/audit/AuditLog.ts';
  const original = AuditLog.prototype.append;
  let receiptAttempts = 0;
  let detachedPageReads = 0;
  if (process.env.TEST_SINGLE_SNAPSHOT === '1') {
    const page = AuditLog.prototype.page;
    AuditLog.prototype.page = function(...args) {
      detachedPageReads++;
      return page.apply(this, args);
    };
  }
  if (process.env.TEST_RECEIPT_IO_FAILURE === '1') {
    AuditLog.prototype.append = function(actor, action, details) {
      if (action === 'read_access') {
        receiptAttempts++;
        throw Object.assign(new Error('synthetic-path-must-not-leak'), { code: 'ENOSPC' });
      }
      return original.call(this, actor, action, details);
    };
  }
  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/api/platform/audit?limit=1';
    const denied = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer synthetic-fixture' },
      signal: AbortSignal.timeout(3000),
    });
    const text = await response.text();
    console.log('AUDIT_PROBE ' + JSON.stringify({
      denied: denied.status, status: response.status, text, receiptAttempts, detachedPageReads,
    }));
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
`;

function serveSnapshot(dataDir: string, receiptIoFailure = false, singleSnapshot = false) {
  const child = Bun.spawnSync([process.execPath, '-e', probe], {
    cwd: path.resolve(__dirname, '../../..'),
    env: {
      PATH: process.env.PATH,
      HOME: dataDir,
      PLATFORM_DATA_DIR: dataDir,
      TEST_RECEIPT_IO_FAILURE: receiptIoFailure ? '1' : '0',
      TEST_SINGLE_SNAPSHOT: singleSnapshot ? '1' : '0',
      PLATFORM_API_KEYS: JSON.stringify({ 'synthetic-fixture': 'INTERNAL' }),
    },
    timeout: 6000,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  expect(child.exitCode).toBe(0);
  const line = child.stdout.toString().split('\n').find(line => line.startsWith('AUDIT_PROBE '));
  expect(line).toBeDefined();
  return JSON.parse(line!.slice('AUDIT_PROBE '.length)) as { denied: number; status: number; text: string; receiptAttempts: number; detachedPageReads: number };
}

it.each([true, false])('an authenticated journal read requires a framed startup snapshot (%s)', framed => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-reader-framing-'));
  const file = path.join(dataDir, 'audit.log');
  try {
    const log = new AuditLog(file);
    log.append('fixture-owner', 'fixture-event', { stub: 'synthetic-only' });
    const framedBytes = fs.readFileSync(file);
    expect(framedBytes.at(-1)).toBe(10);
    const initial = framed ? framedBytes : framedBytes.subarray(0, -1);
    fs.writeFileSync(file, initial);
    if (!framed) expect(new AuditLog(file).verify().valid).toBe(true);
    const response = serveSnapshot(dataDir);
    expect(response.denied).toBe(401);
    if (framed) {
      expect(response.status).toBe(200);
      const body = JSON.parse(response.text);
      expect(body.entries).toHaveLength(1);
      expect(body.verification.valid).toBe(true);
      const checked = new AuditLog(file);
      expect(checked.verify().valid).toBe(true);
      expect(checked.page({ limit: 1 }).entries[0]?.action).toBe('read_access');
      expect(fs.readFileSync(file).subarray(0, initial.length)).toEqual(initial);
    } else {
      expect(response.status).toBe(503);
      expect(JSON.parse(response.text)).toEqual({
        error: 'Audit journal could not be verified',
        verification: { valid: false, brokenAtSeq: null },
      });
      expect(fs.readFileSync(file)).toEqual(initial);
    }
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

it('records the first receipt for a genuinely empty startup journal', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-reader-empty-'));
  try {
    const response = serveSnapshot(dataDir);
    expect(response.denied).toBe(401);
    expect(response.status).toBe(200);
    expect(JSON.parse(response.text).entries).toEqual([]);
    const log = new AuditLog(path.join(dataDir, 'audit.log'));
    expect(log.verify().valid).toBe(true);
    expect(log.page({ limit: 1 }).entries[0]?.action).toBe('read_access');
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

it('strict verification rejects a changed indexed size despite an intact chain', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-reader-size-'));
  const file = path.join(dataDir, 'audit.log');
  try {
    const log = new AuditLog(file);
    log.append('fixture-owner', 'fixture-event', {});
    fs.appendFileSync(file, '\n');
    expect(log.verify().valid).toBe(true);
    expect(log.verify({ requireFinalDelimiter: true })).toEqual({ valid: false, brokenAtSeq: null });
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});


it('withholds a verified audit page when writing its read receipt fails', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-receipt-io-'));
  const file = path.join(dataDir, 'audit.log');
  try {
    const journal = new AuditLog(file);
    journal.append('fixture-owner', 'fixture-event', { stub: 'synthetic-page-not-returned' });
    const initial = fs.readFileSync(file);
    expect(journal.verify({ requireFinalDelimiter: true }).valid).toBe(true);

    const response = serveSnapshot(dataDir, true);
    expect(response.denied).toBe(401);
    expect(response.receiptAttempts).toBe(1);
    expect(response.status).toBe(503);
    expect(JSON.parse(response.text)).toEqual({ error: 'Audit read receipt could not be confirmed' });
    expect(fs.readFileSync(file)).toEqual(initial);
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

it('serves the page from the same LFs and bytes already verified', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-page-snapshot-'));
  const file = path.join(dataDir, 'audit.log');
  try {
    const journal = new AuditLog(file);
    journal.append('fixture-owner', 'fixture-event', { id: 11 });
    const last = journal.append('fixture-owner', 'fixture-event', { id: 12 });

    const response = serveSnapshot(dataDir, false, true);
    expect(response.denied).toBe(401);
    expect(response.status).toBe(200);
    expect(JSON.parse(response.text)).toEqual({
      entries: [last],
      total: 2,
      matched: 2,
      nextBefore: 1,
      verification: { valid: true, brokenAtSeq: null },
    });
    expect(response.detachedPageReads).toBe(0);
    const after = new AuditLog(file);
    expect(after.verify({ requireFinalDelimiter: true }).valid).toBe(true);
    expect(after.page({ limit: 1 }).entries[0]?.action).toBe('read_access');
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
