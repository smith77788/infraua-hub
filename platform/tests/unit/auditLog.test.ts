import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { AuditLog } from '../../core/audit/AuditLog';
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

describe('AuditLog', () => {
  let dir: string;
  let filePath: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-test-'));
    filePath = path.join(dir, 'audit.log');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('chains entries and verifies intact', () => {
    const log = new AuditLog(filePath);
    log.append('actor1', 'action1', { a: 1 });
    log.append('actor2', 'action2', { b: 2 });

    expect(log.verify()).toEqual({ valid: true, brokenAtSeq: null });
    expect(log.all()).toHaveLength(2);
  });

  it('reads an unframed final record after reopen but does not append to it', () => {
    const log = new AuditLog(filePath);
    log.append('fixture', 'start', { name: 'Україна' });
    const committed = log.append('fixture', 'check', { name: 'перевірка' });
    const intact = fs.readFileSync(filePath);
    expect(intact.at(-1)).toBe(10);
    const unframed = intact.subarray(0, -1);
    fs.writeFileSync(filePath, unframed);

    const reopened = new AuditLog(filePath);
    expect(reopened.size()).toBe(2);
    expect(reopened.page({ limit: 1 }).entries).toEqual([committed]);
    expect(() => reopened.append('fixture', 'next', {})).toThrow('missing final newline');
    expect(reopened.size()).toBe(2);
    expect(fs.readFileSync(filePath)).toEqual(unframed);

    fs.writeFileSync(filePath, intact); // Restore the known synthetic snapshot, then reopen.
    const recovered = new AuditLog(filePath);
    expect(recovered.append('fixture', 'next', {}).seq).toBe(2);
    expect(recovered.verify()).toEqual({ valid: true, brokenAtSeq: null });
  });

  it('does not append to startup whitespace without a physical delimiter', () => {
    const log = new AuditLog(filePath);
    log.append('fixture', 'start', {});
    const observed = Buffer.concat([fs.readFileSync(filePath), Buffer.from(' ')]);
    fs.writeFileSync(filePath, observed);
    const reopened = new AuditLog(filePath);
    expect(reopened.size()).toBe(1);
    expect(() => reopened.append('fixture', 'next', {})).toThrow('missing final newline');
    expect(fs.readFileSync(filePath)).toEqual(observed);
  });

  it('can append to an existing empty journal', () => {
    fs.writeFileSync(filePath, '');
    const log = new AuditLog(filePath);
    expect(log.append('fixture', 'first', {}).seq).toBe(0);
    expect(log.verify()).toEqual({ valid: true, brokenAtSeq: null });
  });

  it('publishes no index entry after an append that the filesystem refused', () => {
    const log = new AuditLog(filePath);
    const first = log.append('fixture', 'read_access', { id: 1 });
    const preserved = filePath + '.preserved';
    fs.renameSync(filePath, preserved);
    fs.mkdirSync(filePath);
    try {
      expect(() => log.append('uncommitted', 'read_access', { id: 2 })).toThrow();
      expect(log.size()).toBe(1);
    } finally {
      fs.rmdirSync(filePath);
      fs.renameSync(preserved, filePath);
    }
    expect(log.page({ actor: 'uncommitted' }).entries).toEqual([]);
    expect(log.page({ limit: 2 }).entries).toEqual([first]);
    const recovered = log.append('fixture', 'read_access', { id: 3 });
    expect(recovered.seq).toBe(first.seq + 1);
    expect(recovered.prev_hash).toBe(first.hash);
    expect(new AuditLog(filePath).verify()).toEqual({ valid: true, brokenAtSeq: null });
  });

  for (const changedTail of ['partial-line', 'same-size-record'] as const) {
    it(`refuses to extend a ${changedTail} after an ambiguous append failure`, () => {
      const log = new AuditLog(filePath);
      const first = log.append('fixture', 'read_access', { id: 1 });
      const committed = fs.readFileSync(filePath, 'utf-8');
      // Induce an actual append error without altering the committed bytes.
      const saved = filePath + '.snapshot';
      fs.renameSync(filePath, saved);
      fs.mkdirSync(filePath);
      try {
        expect(() => log.append('fixture', 'read_access', { id: 2 })).toThrow();
      } finally {
        fs.rmdirSync(filePath);
        fs.renameSync(saved, filePath);
      }
      // Reproduce the disk state of an uncertain write or unexpected replacement.
      const observed = changedTail === 'partial-line'
        ? committed + '{"seq":1,"actor":"truncated'
        : committed.replace('"id":1', '"id":9');
      expect(observed).not.toBe(committed);
      fs.writeFileSync(filePath, observed, 'utf-8');

      expect(() => log.append('fixture', 'read_access', { id: 3 }))
        .toThrow('Audit log changed after an append failure');
      expect(log.size()).toBe(1);
      expect(fs.readFileSync(filePath, 'utf-8')).toBe(observed);

      // Simulate an operator restoring the known test snapshot, not an auto-repair.
      fs.writeFileSync(filePath, committed, 'utf-8');
      const next = log.append('fixture', 'read_access', { id: 4 });
      expect(next.seq).toBe(1);
      expect(next.prev_hash).toBe(first.hash);
      expect(new AuditLog(filePath).verify()).toEqual({ valid: true, brokenAtSeq: null });
    });
  }

  it.each(['last', 'preceding'] as const)('requires the %s newline around the indexed tail', (edge) => {
    const log = new AuditLog(filePath);
    log.append('fixture', 'read_access', { id: 1 });
    log.append('fixture', 'read_access', { id: 2 });
    const committed = fs.readFileSync(filePath, 'utf-8');
    const saved = filePath + '.snapshot';
    fs.renameSync(filePath, saved);
    fs.mkdirSync(filePath);
    try {
      expect(() => log.append('fixture', 'read_access', { id: 3 })).toThrow();
    } finally {
      fs.rmdirSync(filePath);
      fs.renameSync(saved, filePath);
    }
    const index = edge === 'last' ? committed.length - 1 : committed.indexOf('\n');
    expect(committed[index]).toBe('\n');
    const damaged = committed.slice(0, index) + ' ' + committed.slice(index + 1);
    fs.writeFileSync(filePath, damaged, 'utf-8');
    expect(() => log.append('fixture', 'read_access', { id: 4 }))
      .toThrow('Audit log changed after an append failure');
    expect(log.size()).toBe(2);
    expect(fs.readFileSync(filePath, 'utf-8')).toBe(damaged);
  });

  it('detects tampering with a past entry', () => {
    const log = new AuditLog(filePath);
    log.append('actor1', 'action1', { a: 1 });
    log.append('actor2', 'action2', { b: 2 });

    const lines = fs.readFileSync(filePath, 'utf-8').split('\n').filter(Boolean);
    const tampered = JSON.parse(lines[0]);
    tampered.details = { a: 999 };
    lines[0] = JSON.stringify(tampered);
    fs.writeFileSync(filePath, lines.join('\n') + '\n');

    const reloaded = new AuditLog(filePath);
    const verification = reloaded.verify();
    expect(verification.valid).toBe(false);
  });

  it('reloads and continues the chain across instances', () => {
    const log1 = new AuditLog(filePath);
    log1.append('actor1', 'action1', {});

    const log2 = new AuditLog(filePath);
    log2.append('actor2', 'action2', {});

    expect(log2.all()).toHaveLength(2);
    expect(log2.verify().valid).toBe(true);
  });
});

describe('the log survives its own growth', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-growth-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const build = (n: number) => {
    const file = path.join(dir, 'audit.log');
    const log = new AuditLog(file);
    for (let i = 0; i < n; i++) {
      log.append(i % 2 === 0 ? 'olena' : 'petro', i % 3 === 0 ? 'read_access' : 'tool_call', {
        route: '/api/platform/graph',
        returned: { nodes: i },
      });
    }
    return { file, log };
  };

  it('reopens from disk with the chain intact', () => {
    const { file } = build(200);
    // The index is rebuilt from the file; nothing is carried over in memory.
    const reopened = new AuditLog(file);
    expect(reopened.size()).toBe(200);
    expect(reopened.verify().valid).toBe(true);
    // And the chain continues from where it left off rather than restarting.
    const next = reopened.append('olena', 'tool_call', {});
    expect(next.seq).toBe(200);
    expect(new AuditLog(file).verify().valid).toBe(true);
  });

  it('pages from disk without holding the entries', () => {
    const { log } = build(500);
    const page = log.page({ limit: 10 });
    expect(page.entries).toHaveLength(10);
    expect(page.total).toBe(500);
    // Newest first, so the cursor walks backwards through history.
    expect(page.entries[0].seq).toBe(499);
    expect(page.entries[9].seq).toBe(490);

    const older = log.page({ limit: 10, before: page.nextBefore! });
    expect(older.entries[0].seq).toBe(489);
  });

  it('filters before it cuts the page, not after', () => {
    // "The last N things this principal did", not "whatever of theirs happens
    // to be in the last N entries overall" — the second lies by omission.
    const { log } = build(500);
    const mine = log.page({ actor: 'olena', limit: 5 });
    expect(mine.entries).toHaveLength(5);
    expect(mine.entries.every((e) => e.actor === 'olena')).toBe(true);
    expect(mine.matched).toBe(250);
  });

  it('answers a filter that never matched anything with nothing', () => {
    const { log } = build(50);
    const none = log.page({ actor: 'somebody-else' });
    expect(none.entries).toHaveLength(0);
    expect(none.matched).toBe(0);
    // Different from "no filter", which would have returned everything.
    expect(none.total).toBe(50);
  });

  it('still detects tampering, which is the whole point', () => {
    const { file } = build(100);
    const lines = fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean);
    const tampered = JSON.parse(lines[42]);
    tampered.details = { returned: { nodes: 999999 } };
    lines[42] = JSON.stringify(tampered);
    fs.writeFileSync(file, lines.join('\n') + '\n', 'utf-8');

    const check = new AuditLog(file).verify();
    expect(check.valid).toBe(false);
    expect(check.brokenAtSeq).toBe(42);
  });

  it('detects a deleted entry, not only an altered one', () => {
    const { file } = build(100);
    const lines = fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean);
    lines.splice(60, 1);
    fs.writeFileSync(file, lines.join('\n') + '\n', 'utf-8');
    expect(new AuditLog(file).verify().valid).toBe(false);
  });
});
