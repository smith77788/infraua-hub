import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import path from "node:path";

const reasons = {
  anchor: "missing or invalid trusted snapshot anchor",
  regular: "snapshot must be a regular file, not a link",
  isolated: "snapshot must be a separate copy, not a hard link",
  changed: "snapshot moved or changed during verification",
  mismatch: "snapshot differs from the trusted anchor",
  frame: "snapshot is missing its final record delimiter",
  chain: "the audit chain could not be verified",
  unreadable: "the snapshot could not be read",
};

function deny(code) {
  return { ok: false, reason: reasons[code] };
}

const same = (a, b) =>
  a.isFile() &&
  b.isFile() &&
  a.nlink === 1n &&
  b.nlink === 1n &&
  a.dev === b.dev &&
  a.ino === b.ino &&
  a.size === b.size &&
  a.mtimeNs === b.mtimeNs &&
  a.ctimeNs === b.ctimeNs;

/** Offline verification only: the expected values must come from a separately
 * protected checkpoint created at backup time, never from the candidate copy. */
export async function checkAuditRestore(file, anchor) {
  try {
    return await verifySnapshot(file, anchor);
  } catch {
    // Descriptor close can reject from the inner finally after verification.
    // A failed cleanup is not a confirmed preflight, and errors stay private.
    return deny("unreadable");
  }
}

async function verifySnapshot(file, anchor) {
  if (
    !Number.isSafeInteger(anchor?.bytes) ||
    anchor.bytes < 0 ||
    typeof anchor.sha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(anchor.sha256)
  )
    return deny("anchor");

  let handle;
  try {
    const entry = await lstat(file, { bigint: true });
    if (!entry.isFile()) return deny("regular");
    if (entry.nlink !== 1n) return deny("isolated");
    handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const before = await handle.stat({ bigint: true });
    if (!same(entry, before)) return deny("changed");
    if (before.size !== BigInt(anchor.bytes)) return deny("mismatch");

    const hash = createHash("sha256");
    const buffer = Buffer.alloc(1 << 20);
    const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    const maxFrame = 16 << 20;
    let bytes = 0,
      last = -1,
      entries = 0,
      broken = false;
    let previous = "0".repeat(64),
      fragments = [],
      pending = 0;

    // Read the chain from the same pinned descriptor as the checkpoint digest.
    // Mirror AuditLog's on-disk hash format, but require contiguous integers.
    function accept(frame) {
      try {
        const row = JSON.parse(decoder.decode(frame));
        const { seq, timestamp, actor, action, details, prev_hash, hash } = row;
        if (
          seq !== entries ||
          prev_hash !== previous ||
          typeof timestamp !== "string" ||
          typeof actor !== "string" ||
          typeof action !== "string"
        )
          return false;
        const serialized = JSON.stringify(details);
        const payload = [seq, timestamp, actor, action, String(serialized), prev_hash].join("|");
        if (createHash("sha256").update(payload).digest("hex") !== hash) return false;
        previous = hash;
        entries++;
        return true;
      } catch {
        return false;
      }
    }

    while (bytes < anchor.bytes) {
      const { bytesRead } = await handle.read(
        buffer,
        0,
        Math.min(buffer.length, anchor.bytes - bytes),
        bytes,
      );
      if (bytesRead === 0) return deny("changed");
      bytes += bytesRead;
      const block = buffer.subarray(0, bytesRead);
      last = block.at(-1);
      hash.update(block);
      if (broken) continue;
      let start = 0,
        end;
      while ((end = block.indexOf(10, start)) !== -1) {
        const part = block.subarray(start, end);
        if (
          pending + part.length > maxFrame ||
          !accept(pending ? Buffer.concat([...fragments, part], pending + part.length) : part)
        ) {
          broken = true;
          break;
        }
        fragments = [];
        pending = 0;
        start = end + 1;
      }
      if (!broken && start < bytesRead) {
        const part = block.subarray(start);
        pending += part.length;
        if (pending > maxFrame) broken = true;
        else fragments.push(Buffer.from(part));
      }
      if (broken) fragments = [];
    }
    if (bytes !== anchor.bytes || hash.digest("hex") !== anchor.sha256) return deny("mismatch");
    if (
      !same(before, await handle.stat({ bigint: true })) ||
      !same(before, await lstat(file, { bigint: true }))
    )
      return deny("changed");
    if (bytes !== 0 && last !== 10) return deny("frame");

    return broken ? deny("chain") : { ok: true, bytes, entries };
  } catch {
    return deny("unreadable");
  } finally {
    await handle?.close();
  }
}

if (import.meta.main) {
  const [flag, file, bytes, sha256, ...extra] = process.argv.slice(2);
  if (
    flag !== "--offline-copy" ||
    !file ||
    !/^(0|[1-9]\d*)$/.test(bytes || "") ||
    extra.length ||
    !path.isAbsolute(file)
  ) {
    console.error(
      "Usage: bun scripts/ops/audit-restore-preflight.mjs --offline-copy /absolute/audit.log BYTES SHA256",
    );
    process.exitCode = 2;
  } else {
    const result = await checkAuditRestore(file, { bytes: Number(bytes), sha256 });
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  }
}
