import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { TextDecoder } from 'util';

export type StorageRestoreReceipt = 'unverified' | 'verified-at-startup';

const REFUSED = 'Platform startup restore receipt could not be verified; no state was initialized.';
const FILES = [
  'air-activity.log', 'alerts.json', 'audit.log', 'cases.json', 'documents.json',
  'graph.json', 'infra-layers.json', 'pending-actions.json', 'revisions.log', 'snapshots.log',
] as const;
const CHECKPOINTS = 'revision-snapshots';
const MAX_CHECKPOINTS = 512;
const MAX_RECEIPT_CHARS = 64 * 1024;
const MAX_BYTES = 1024n * 1024n * 1024n;

type Observation = fs.BigIntStats | null;
type Digest = string | null;

function refuse(): never { throw new Error(REFUSED); }

function ownObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function sameIdentity(a: fs.BigIntStats, b: fs.BigIntStats): boolean {
  return a.dev === b.dev && a.ino === b.ino;
}

function regular(s: fs.BigIntStats): boolean {
  return s.isFile() && s.nlink === 1n;
}

function sameFile(a: fs.BigIntStats, b: fs.BigIntStats): boolean {
  return sameIdentity(a, b) && regular(a) && regular(b) &&
    a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}

function inspect(file: string): Observation {
  try { return fs.lstatSync(file, { bigint: true }); }
  catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

function digest(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

function checkpointName(name: string): boolean {
  return /^snapshot-[0-9]{12,16}\.json$/.test(name) &&
    Number.isSafeInteger(Number(name.slice(9, -5)));
}

function parseReceipt(raw: string): Record<string, unknown> {
  if (raw.length > MAX_RECEIPT_CHARS) refuse();
  const value: unknown = JSON.parse(raw);
  if (!ownObject(value) || Object.keys(value).sort().join(',') !== [...FILES, CHECKPOINTS].sort().join(',')) refuse();
  // Allowed keys/digests use plain ASCII without escapes or embedded whitespace.
  // Canonical serialization in insertion order rejects duplicate keys at both
  // levels, including same-value duplicates, while accepting key order/spacing.
  if (raw.replace(/[ \t\r\n]/g, '') !== JSON.stringify(value)) refuse();
  if (!digest(value['documents.json'])) refuse(); // this constructor would otherwise create an empty store
  if (!FILES.every(name => value[name] === null || digest(value[name]))) refuse();
  const checkpoints = value[CHECKPOINTS];
  if (checkpoints !== null && (!ownObject(checkpoints) ||
    Object.keys(checkpoints).length > MAX_CHECKPOINTS ||
    !Object.entries(checkpoints).every(([name, hash]) => checkpointName(name) && digest(hash)))) refuse();
  return value;
}

/**
 * Verifies only the known startup state files and revision checkpoints.
 * Caller must supply an independently verified source receipt and quiescent
 * destination. No state initialization/repair, no sandbox or other files
 * read, no schema/chain/full restore/mount/continuous identity guarantee.
 */
function verifyRestore(dataDir: string | undefined, raw: string | undefined): void {
  if (process.platform !== 'linux' || !dataDir || !raw ||
    !path.isAbsolute(dataDir) || dataDir === '/' || path.resolve(dataDir) !== dataDir ||
    fs.realpathSync(dataDir) !== dataDir) refuse();
  const expected = parseReceipt(raw);
  const beforeRoot = fs.lstatSync(dataDir, { bigint: true });
  if (!beforeRoot.isDirectory()) refuse();
  const flags = fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW;
  const rootFd = fs.openSync(dataDir, flags);
  let checkpointFd: number | undefined;
  try {
    const root = fs.fstatSync(rootFd, { bigint: true });
    const anchor = `/proc/self/fd/${rootFd}`;
    const confirmRoot = () => {
      const current = fs.lstatSync(dataDir, { bigint: true });
      if (!root.isDirectory() || !current.isDirectory() || !sameIdentity(beforeRoot, root) ||
        !sameIdentity(root, current) || fs.realpathSync(dataDir) !== dataDir ||
        !sameIdentity(root, fs.statSync(anchor, { bigint: true }))) refuse();
    };
    confirmRoot();
    let total = 0n;
    const observations = new Map<string, Observation>();
    const buffer = Buffer.alloc(64 * 1024);
    const verifyFile = (file: string, wanted: Digest, auditFraming = false) => {
      const before = inspect(file);
      if (wanted === null) {
        if (before !== null) refuse();
        observations.set(file, null);
        return;
      }
      if (!before || !regular(before) || before.size < 0n || total + before.size > MAX_BYTES) refuse();
      const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      try {
        const opened = fs.fstatSync(fd, { bigint: true });
        if (!sameFile(before, opened)) refuse();
        const hash = crypto.createHash('sha256');
        // Only audit byte framing, not the JSON/hash-chain semantics. Decode
        // incrementally and discard each chunk: never retain an entire record.
        const framingDecoder = auditFraming ? new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }) : undefined;
        let lastByte: number | undefined;
        let count = 0n;
        for (;;) {
          const read = fs.readSync(fd, buffer, 0, buffer.length, null);
          if (read === 0) break;
          count += BigInt(read);
          if (count > opened.size || total + count > MAX_BYTES) refuse();
          const bytes = buffer.subarray(0, read);
          hash.update(bytes);
          if (framingDecoder) {
            framingDecoder.decode(bytes, { stream: true });
            lastByte = bytes[bytes.length - 1];
          }
        }
        if (framingDecoder) {
          framingDecoder.decode(); // Reject an unfinished UTF-8 sequence.
          // A non-empty log missing the final LF would concatenate records
          // on a later append. An independently attested empty log is valid.
          if (lastByte !== undefined && lastByte !== 0x0a) refuse();
        }
        const after = inspect(file);
        if (count !== opened.size || hash.digest('hex') !== wanted || !after ||
          !sameFile(opened, fs.fstatSync(fd, { bigint: true })) || !sameFile(opened, after)) refuse();
        total += count;
        observations.set(file, opened);
      } finally { fs.closeSync(fd); }
    };

    for (const name of FILES) {
      confirmRoot();
      verifyFile(path.join(anchor, name), expected[name] as Digest, name === 'audit.log');
    }

    const checkpointsPath = path.join(anchor, CHECKPOINTS);
    const checkpointReceipt = expected[CHECKPOINTS];
    const beforeCheckpoints = inspect(checkpointsPath);
    let confirmCheckpoints = () => {
      if (inspect(checkpointsPath) !== null) refuse();
    };
    if (checkpointReceipt !== null) {
      if (!beforeCheckpoints?.isDirectory()) refuse();
      checkpointFd = fs.openSync(checkpointsPath, flags);
      const opened = fs.fstatSync(checkpointFd, { bigint: true });
      const checkpointAnchor = `/proc/self/fd/${checkpointFd}`;
      const hashes = checkpointReceipt as Record<string, string>;
      const names = Object.keys(hashes).sort();
      confirmCheckpoints = () => {
        const current = inspect(checkpointsPath);
        if (!opened.isDirectory() || !current?.isDirectory() ||
          !sameIdentity(beforeCheckpoints, opened) || !sameIdentity(opened, current) ||
          !sameIdentity(opened, fs.statSync(checkpointAnchor, { bigint: true }))) refuse();
        // Bounded enumeration; do not enumerate or hash unknown root paths.
        const dir = fs.opendirSync(checkpointAnchor);
        const seen: string[] = [];
        try {
          for (;;) {
            const entry = dir.readSync();
            if (!entry) break;
            if (seen.length >= MAX_CHECKPOINTS || !entry.isFile() || !checkpointName(entry.name)) refuse();
            seen.push(entry.name);
          }
        } finally { dir.closeSync(); }
        if (seen.sort().join(',') !== names.join(',')) refuse();
      };
      confirmCheckpoints();
      for (const name of names) {
        confirmRoot();
        verifyFile(path.join(checkpointAnchor, name), hashes[name]);
      }
    }
    confirmRoot();
    confirmCheckpoints();
    for (const [file, observed] of observations) {
      const current = inspect(file);
      if (observed === null ? current !== null : !current || !sameFile(observed, current)) refuse();
    }
    confirmCheckpoints();
    confirmRoot();
  } finally {
    try { if (checkpointFd !== undefined) fs.closeSync(checkpointFd); }
    finally { fs.closeSync(rootFd); }
  }
}

export function storageRestoreReceipt(env: NodeJS.ProcessEnv): StorageRestoreReceipt {
  const mode = env.PLATFORM_STARTUP_MODE ?? 'fresh';
  if (mode === 'fresh' && env.PLATFORM_RESTORE_RECEIPT === undefined) return 'unverified';
  try {
    if (mode !== 'restore') refuse();
    verifyRestore(env.PLATFORM_DATA_DIR, env.PLATFORM_RESTORE_RECEIPT);
    return 'verified-at-startup';
  } catch {
    throw new Error(REFUSED); // Never reveal paths, digests, receipt data or raw errors.
  }
}
