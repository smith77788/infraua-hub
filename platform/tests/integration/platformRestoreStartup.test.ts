import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';
import { beforeEach, afterEach, describe, expect, it } from 'bun:test';

const REFUSED = 'Platform startup restore receipt could not be verified; no state was initialized.';
const STATUS = 'Platform known-state startup receipt: ';
const INITIAL = {
  'graph.json': '{"nodes":[],"edges":[]}',
  'audit.log': '',
  'documents.json': '[]',
  'cases.json': '[]',
};
const hash = (bytes: string | Buffer) => crypto.createHash('sha256').update(bytes).digest('hex');
const receipt = {
  ...Object.fromEntries(Object.entries(INITIAL).map(([name, contents]) => [name, hash(contents)])),
  'air-activity.log': null,
  'alerts.json': null,
  'infra-layers.json': null,
  'pending-actions.json': null,
  'revisions.log': null,
  'snapshots.log': null,
  'revision-snapshots': null,
};
const seed = (dir: string) => {
  for (const [name, contents] of Object.entries(INITIAL)) fs.writeFileSync(path.join(dir, name), contents);
};

// Fresh child for each import: the actual API module reads environment at startup.
// No provider credentials, no outside transport, only local HTTP liveness.
const childCode = `
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname !== '127.0.0.1' || url.protocol !== 'http:' || !url.port) throw new Error('external fetch refused');
  return nativeFetch(input, {...init, redirect: 'error'});
};
const denied = () => { throw new Error('external transport refused'); };
const tls = require('node:tls'); tls.connect = denied;
const dns = require('node:dns');
const lookup = dns.lookup;
dns.lookup = (host, ...args) => { if (host !== '127.0.0.1') throw new Error('external DNS refused'); return lookup.call(dns, host, ...args); };
for (const k of Object.keys(dns)) if (k === 'reverse' || k.startsWith('resolve')) if (typeof dns[k] === 'function') dns[k] = denied;
const net = require('node:net');
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function(...args) {
 const opts = Array.isArray(args[0]) ? args[0][0] : args[0];
 if (!opts || typeof opts !== 'object' || (opts.host !== '127.0.0.1' && opts.hostname !== '127.0.0.1')) throw new Error('external socket refused');
 return connect.apply(this, args);
};
const {app} = await import('./platform/api/server.ts');
const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
try {
 const address = server.address();
 const response = await fetch('http://127.0.0.1:' + address.port + '/api/platform/health');
 console.log('HEALTH=' + JSON.stringify({status: response.status, body: await response.json(), cache: response.headers.get('cache-control')}));
} finally { await new Promise(resolve => server.close(resolve)); }
process.exit(0);
`;

describe('platform known-state startup receipt', () => {
  let scratch: string;
  let root: string;
  let env: Record<string, string>;
  beforeEach(() => {
    scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'infraua-restore-'));
    root = path.join(scratch, 'data'); fs.mkdirSync(root);
    const home = path.join(scratch, 'home'); fs.mkdirSync(home);
    env = {
      HOME: home,
      PATH: process.env.PATH ?? '/usr/bin:/bin',
      PLATFORM_DATA_DIR: root,
      PLATFORM_STARTUP_MODE: 'restore',
      PLATFORM_RESTORE_RECEIPT: JSON.stringify(receipt),
      PLATFORM_API_KEYS: '{"synthetic":"PUBLIC"}',
    };
  });
  afterEach(() => fs.rmSync(scratch, { recursive: true, force: true }));

  async function boot() {
    const proc = Bun.spawn([process.execPath, '--eval', childCode], {
      cwd: path.resolve(__dirname, '../../..'),
      env, stdout: 'pipe', stderr: 'pipe',
    });
    const timer = setTimeout(() => proc.kill(), 10000);
    try {
      const [code, stdout, stderr] = await Promise.all([
        proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text(),
      ]);
      return { code, stdout, stderr };
    } finally { clearTimeout(timer); }
  }

  async function refused() {
    const result = await boot();
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain(REFUSED);
    expect(result.stdout).not.toContain('HEALTH=');
    expect(result.stderr).not.toContain(root);
  }

  async function healthy(status: 'verified-at-startup' | 'unverified') {
    const result = await boot();
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(STATUS + status);
    const line = result.stdout.split('\n').find(l => l.startsWith('HEALTH='));
    expect(line).toBeDefined();
    expect(JSON.parse(line!.slice(7))).toEqual({status: 200, body: {status:'ok'}, cache:'no-store'});
  }

  function auditLine(seq: number, prev_hash: string, details: unknown): { line: string; hash: string } {
    const entry = {
      seq, timestamp: '2026-01-01T00:00:00.000Z', actor: 'synthetic',
      action: 'fixture', details, prev_hash,
    };
    const digest = hash(`${entry.seq}|${entry.timestamp}|${entry.actor}|${entry.action}|${JSON.stringify(entry.details)}|${entry.prev_hash}`);
    return { line: JSON.stringify({ ...entry, hash: digest }), hash: digest };
  }

  function withAudit(bytes: Buffer | string) {
    seed(root);
    fs.writeFileSync(path.join(root, 'audit.log'), bytes);
    env.PLATFORM_RESTORE_RECEIPT = JSON.stringify({ ...receipt, 'audit.log': hash(bytes) });
  }

  async function refuseAudit(bytes: Buffer | string) {
    withAudit(bytes);
    const result = await boot();
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain(REFUSED);
    expect(result.stderr).not.toContain('PRIVATE_AUDIT_FIXTURE');
    expect(result.stderr).not.toContain(root);
    expect(result.stdout).not.toContain(STATUS + 'verified-at-startup');
    expect(result.stdout).not.toContain('HEALTH=');
    expect(fs.readdirSync(root).sort()).toEqual(Object.keys(INITIAL).sort());
    expect(fs.readFileSync(path.join(root, 'audit.log'))).toEqual(Buffer.from(bytes));
    for (const [name, contents] of Object.entries(INITIAL)) {
      if (name !== 'audit.log') expect(fs.readFileSync(path.join(root, name),'utf8')).toBe(contents);
    }
  }

  it('refuses byte-matching audit JSON missing its terminal newline', async () => {
    await refuseAudit(auditLine(0, '0'.repeat(64), 'PRIVATE_AUDIT_FIXTURE').line);
  });

  it('refuses invalid UTF-8 even when replacement-decoded record would have a valid hash', async () => {
    const bytes = Buffer.from(auditLine(0, '0'.repeat(64), 'PRIVATE_AUDIT_FIXTURE\ufffd').line + '\n');
    const mark = bytes.indexOf(Buffer.from('\ufffd'));
    expect(mark).toBeGreaterThan(0);
    await refuseAudit(Buffer.concat([bytes.subarray(0,mark),Buffer.from([0xFF]),bytes.subarray(mark+3)]));
  });

  it('refuses an invalid UTF-8 sequence crossing the 64KiB read boundary', async () => {
    const marker = '\ufffd';
    const base = auditLine(0, '0'.repeat(64), marker);
    const prefixBytes = Buffer.from(base.line).indexOf(Buffer.from(marker));
    const bytes = Buffer.from(auditLine(0,'0'.repeat(64),'x'.repeat(65535-prefixBytes)+marker).line+'\n');
    const mark = bytes.indexOf(Buffer.from(marker));
    expect(mark).toBe(65535);
    // A lead byte directly before the boundary, followed by ASCII at next read.
    await refuseAudit(Buffer.concat([bytes.subarray(0,mark),Buffer.from([0xE2,0x41]),bytes.subarray(mark+3)]));
  });

  it.each([65535,65536,65537,2*65536+1])('keeps valid audit JSONL at byte length %d', async length => {
    const base = auditLine(0,'0'.repeat(64),'');
    const record = auditLine(0,'0'.repeat(64),'x'.repeat(length-Buffer.byteLength(base.line)-1));
    const bytes = record.line+'\n';
    expect(Buffer.byteLength(bytes)).toBe(length);
    withAudit(bytes);
    await healthy('verified-at-startup');
    expect(fs.readFileSync(path.join(root,'audit.log'),'utf8')).toBe(bytes);
  });

  it('accepts valid UTF-8 split across the boundary, and a long complete record unchanged', async () => {
    const marker = 'ї';
    const base = auditLine(0, '0'.repeat(64), marker);
    const prefixBytes = Buffer.from(base.line).indexOf(Buffer.from(marker));
    const first = auditLine(0, '0'.repeat(64),
      'x'.repeat(65535 - prefixBytes) + marker.repeat(100) + 'y'.repeat(2*65536) + '\n');
    expect(Buffer.from(first.line).indexOf(Buffer.from(marker))).toBe(65535);
    const second = auditLine(1, first.hash, undefined);
    const bytes = first.line + '\n' + second.line + '\n';
    withAudit(bytes);
    await healthy('verified-at-startup');
    expect(fs.readFileSync(path.join(root,'audit.log'),'utf8')).toBe(bytes);
  });

  it('preserves independently attested absent audit state', async () => {
    seed(root);
    fs.unlinkSync(path.join(root,'audit.log'));
    env.PLATFORM_RESTORE_RECEIPT = JSON.stringify({...receipt,'audit.log':null});
    await healthy('verified-at-startup');
    expect(fs.existsSync(path.join(root,'audit.log'))).toBe(false);
  });

  it('does not change historical fresh-mode startup behavior', async () => {
    const bytes = auditLine(0,'0'.repeat(64),'fixture').line;
    withAudit(bytes);
    delete env.PLATFORM_STARTUP_MODE;
    delete env.PLATFORM_RESTORE_RECEIPT;
    await healthy('unverified');
    expect(fs.readFileSync(path.join(root,'audit.log'),'utf8')).toBe(bytes);
  });

  it('refuses missing expected files before creating any store', async () => {
    await refused();
    expect(fs.readdirSync(root)).toEqual([]);
  });
  it('refuses missing explicit receipt', async () => {
    delete env.PLATFORM_RESTORE_RECEIPT;
    await refused();
    expect(fs.readdirSync(root)).toEqual([]);
  });
  it.each(['not json', '{}', '[]', 'null', JSON.stringify({...receipt, unknown: null})])('refuses malformed receipt %s', async raw => {
    env.PLATFORM_RESTORE_RECEIPT = raw;
    await refused();
    expect(fs.readdirSync(root)).toEqual([]);
  });
  it.each([false, true])('refuses duplicate expected keys (conflicting: %s)', async conflicting => {
    seed(root);
    env.PLATFORM_RESTORE_RECEIPT = '{"cases.json":"' + (conflicting ? '0'.repeat(64) : hash('[]')) + '",' + JSON.stringify(receipt).slice(1);
    await refused();
  });
  it('refuses absent document digest even with explicit null', async () => {
    seed(root);
    env.PLATFORM_RESTORE_RECEIPT = JSON.stringify({...receipt, 'documents.json':null});
    await refused();
  });
  it('refuses missing data root or relative data root without creating state', async () => {
    env.PLATFORM_DATA_DIR = path.join(root, 'missing');
    await refused();
    expect(fs.existsSync(env.PLATFORM_DATA_DIR)).toBe(false);
    env.PLATFORM_DATA_DIR = path.relative(process.cwd(), root);
    await refused();
    expect(fs.readdirSync(root)).toEqual([]);
  });
  it('refuses a mismatching digest without modifying the store', async () => {
    seed(root);
    fs.writeFileSync(path.join(root,'cases.json'), '[]\n');
    await refused();
    expect(fs.readFileSync(path.join(root,'cases.json'),'utf8')).toBe('[]\n');
  });
  it('refuses a file present despite explicit absence in the external receipt', async () => {
    seed(root);
    fs.writeFileSync(path.join(root,'alerts.json'),'[]');
    await refused();
    expect(fs.readFileSync(path.join(root,'alerts.json'),'utf8')).toBe('[]');
  });
  it.each(['symlink','hardlink','directory'])('refuses %s in a known file slot', async kind => {
    seed(root);
    const file = path.join(root,'cases.json');
    if (kind === 'hardlink') fs.linkSync(file,path.join(root,'alias-target'));
    else {
      fs.renameSync(file,path.join(root,'alias-target'));
      if (kind === 'symlink') fs.symlinkSync(path.join(root,'alias-target'),file);
      else fs.mkdirSync(file);
    }
    await refused();
  });
  it('refuses a symlinked data root even with matching bytes', async () => {
    const actual = path.join(root,'actual'); fs.mkdirSync(actual); seed(actual);
    const alias = path.join(root,'alias'); fs.symlinkSync(actual,alias);
    env.PLATFORM_DATA_DIR = alias;
    await refused();
  });
  it('refuses a checkpoint directory present despite explicit absence', async () => {
    seed(root); fs.mkdirSync(path.join(root,'revision-snapshots'));
    await refused();
  });
  it('refuses extra checkpoint files even when expected checkpoint bytes match', async () => {
    seed(root); const dir=path.join(root,'revision-snapshots');fs.mkdirSync(dir);
    const name='snapshot-000000000001.json';fs.writeFileSync(path.join(dir,name),'{}');
    fs.writeFileSync(path.join(dir,'unexpected'),'{}');
    env.PLATFORM_RESTORE_RECEIPT = JSON.stringify({...receipt,'revision-snapshots':{[name]:hash('{}')}});
    await refused();
  });
  it('refuses a missing or symlinked expected checkpoint', async () => {
    seed(root); const dir=path.join(root,'revision-snapshots');fs.mkdirSync(dir);
    const name='snapshot-000000000001.json';
    env.PLATFORM_RESTORE_RECEIPT = JSON.stringify({...receipt,'revision-snapshots':{[name]:hash('{}')}});
    await refused();
    fs.writeFileSync(path.join(root,'alias-target'),'{}');
    fs.symlinkSync(path.join(root,'alias-target'),path.join(dir,name));
    await refused();
  });
  it('refuses duplicate checkpoint digest keys', async () => {
    seed(root); const dir=path.join(root,'revision-snapshots');fs.mkdirSync(dir);
    const name='snapshot-000000000001.json', bytes='{}';fs.writeFileSync(path.join(dir,name),bytes);
    const prefix=JSON.stringify({...receipt,'revision-snapshots':{[name]:hash(bytes)}}).slice(0,-2);
    env.PLATFORM_RESTORE_RECEIPT=prefix+',"'+name+'":"'+hash(bytes)+'"}}';
    await refused();
  });
  it('refuses an over-limit checkpoint manifest or receipt before initialization', async () => {
    env.PLATFORM_RESTORE_RECEIPT=JSON.stringify({...receipt,'revision-snapshots':Object.fromEntries(Array.from({length:513},(_,i)=>['snapshot-'+String(i).padStart(12,'0')+'.json',hash('{}')]))});
    await refused(); expect(fs.readdirSync(root)).toEqual([]);
    env.PLATFORM_RESTORE_RECEIPT=JSON.stringify(receipt)+' '.repeat(65536);
    await refused(); expect(fs.readdirSync(root)).toEqual([]);
  });
  it('refuses a symlinked checkpoint directory', async () => {
    seed(root); const actual=path.join(root,'actual');fs.mkdirSync(actual);
    fs.symlinkSync(actual,path.join(root,'revision-snapshots'));
    env.PLATFORM_RESTORE_RECEIPT = JSON.stringify({...receipt,'revision-snapshots':{}});
    await refused();
  });
  it('accepts a matching known-state receipt and preserves private liveness-only body', async () => {
    seed(root);
    env.PLATFORM_RESTORE_RECEIPT=JSON.stringify(Object.fromEntries(Object.entries(receipt).reverse()),null,2);
    await healthy('verified-at-startup');
    for (const [name, bytes] of Object.entries(INITIAL)) expect(fs.readFileSync(path.join(root,name),'utf8')).toBe(bytes);
    expect(fs.existsSync(path.join(root,'alerts.json'))).toBe(false);
  });
  it('accepts the exact expected checkpoint set and does not rewrite its bytes', async () => {
    seed(root); const dir=path.join(root,'revision-snapshots');fs.mkdirSync(dir);
    const name='snapshot-000000000001.json', bytes='{"nodes":[],"edges":[]}';
    fs.writeFileSync(path.join(dir,name),bytes);
    env.PLATFORM_RESTORE_RECEIPT=JSON.stringify({...receipt,'revision-snapshots':{[name]:hash(bytes)}});
    await healthy('verified-at-startup');
    expect(fs.readFileSync(path.join(dir,name),'utf8')).toBe(bytes);
  });
  it('retains default fresh initialization and reports unverified privately', async () => {
    delete env.PLATFORM_STARTUP_MODE; delete env.PLATFORM_RESTORE_RECEIPT;
    await healthy('unverified');
    expect(fs.readFileSync(path.join(root,'documents.json'),'utf8')).toBe('[]');
  });
  it('refuses ambiguous or unknown startup mode', async () => {
    delete env.PLATFORM_STARTUP_MODE;
    await refused();
    env.PLATFORM_STARTUP_MODE='restore-typo';
    await refused();
  });
});
