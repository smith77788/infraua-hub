import { afterEach, beforeEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AuditLog } from "../../platform/core/audit/AuditLog.ts";
import { checkAuditRestore } from "./audit-restore-preflight.mjs";

const fingerprint = (bytes) => ({
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
});
let dir, source, copy, expected, first, end, content;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "infraua-restore-test-"));
  source = path.join(dir, "backup.log");
  copy = path.join(dir, "isolated-copy.log");
  const log = new AuditLog(source);
  first = log.append("synthetic-owner", "test", { text: "перевірка" });
  end = log.append("synthetic-owner", "test", { text: "ок" });
  content = fs.readFileSync(source);
  expected = fingerprint(content);
  fs.copyFileSync(source, copy);
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

test("the exact copy verifies without writes, and only a separate drill canary is appended", async () => {
  expect(await checkAuditRestore(copy, expected)).toEqual({
    ok: true,
    bytes: content.length,
    entries: 2,
  });
  expect(fs.readFileSync(copy)).toEqual(content);
  const local = new AuditLog(copy);
  const canary = local.append("synthetic-owner", "restore_drill", {});
  expect([canary.seq, canary.prev_hash]).toEqual([2, end.hash]);
  expect(local.verify().valid).toBe(true);
  expect(fs.readFileSync(source)).toEqual(content);
});

test("an internally valid but older prefix fails the independent checkpoint", async () => {
  fs.writeFileSync(copy, JSON.stringify(first) + "\n");
  expect(new AuditLog(copy).verify().valid).toBe(true);
  expect(await checkAuditRestore(copy, expected)).toMatchObject({
    ok: false,
    reason: "snapshot differs from the trusted anchor",
  });
});

test("matching size with altered bytes does not satisfy the checkpoint", async () => {
  const wrong = Buffer.from(content.toString().replace("ок", "ук"));
  expect(wrong.length).toBe(content.length);
  fs.writeFileSync(copy, wrong);
  expect(await checkAuditRestore(copy, expected)).toMatchObject({
    ok: false,
    reason: "snapshot differs from the trusted anchor",
  });
  expect(await checkAuditRestore(copy, fingerprint(wrong))).toMatchObject({
    ok: false,
    reason: "the audit chain could not be verified",
  });
});

test("a final complete JSON record without a delimiter is not restoration-ready", async () => {
  const incomplete = content.subarray(0, -1);
  fs.writeFileSync(copy, incomplete);
  expect(await checkAuditRestore(copy, fingerprint(incomplete))).toMatchObject({
    ok: false,
    reason: "snapshot is missing its final record delimiter",
  });
});

test("no implicit empty journal, no links and no untrusted anchor", async () => {
  const missing = path.join(dir, "missing.log");
  const link = path.join(dir, "link.log");
  fs.symlinkSync(copy, link);
  expect(await checkAuditRestore(link, expected)).toMatchObject({
    ok: false,
    reason: "snapshot must be a regular file, not a link",
  });
  expect(await checkAuditRestore(missing, expected)).toMatchObject({ ok: false });
  expect(fs.existsSync(missing)).toBe(false);
  expect(await checkAuditRestore(copy, { bytes: expected.bytes, sha256: "bad" })).toMatchObject({
    ok: false,
    reason: "missing or invalid trusted snapshot anchor",
  });
});

test("an anchored malformed record never passes strict chain verification", async () => {
  for (const seq of [null, "0", 4]) {
    const wrong = Buffer.from(
      JSON.stringify({ ...first, seq, prev_hash: "broken", hash: "broken" }) + "\n",
    );
    fs.writeFileSync(copy, wrong);
    const result = await checkAuditRestore(copy, fingerprint(wrong));
    expect(result).toEqual({ ok: false, reason: "the audit chain could not be verified" });
    expect(fs.readFileSync(copy)).toEqual(wrong);
  }
});

test("a noncontiguous numeric sequence is invalid even with a matching link and digest", async () => {
  const entry = { ...first, seq: 4 };
  const raw = `${entry.seq}|${entry.timestamp}|${entry.actor}|${entry.action}|${JSON.stringify(entry.details)}|${entry.prev_hash}`;
  entry.hash = createHash("sha256").update(raw).digest("hex");
  const wrong = Buffer.from(JSON.stringify(entry) + "\n");
  fs.writeFileSync(copy, wrong);
  // Hold the genesis link and record digest valid; only the ordinal is wrong.
  expect(entry.prev_hash).toBe("0".repeat(64));
  expect(await checkAuditRestore(copy, fingerprint(wrong))).toEqual({
    ok: false,
    reason: "the audit chain could not be verified",
  });
  expect(fs.readFileSync(copy)).toEqual(wrong);
});

test("a UTF-8 record spanning read chunks is checked without writes", async () => {
  const example = path.join(dir, "big.log");
  const log = new AuditLog(example);
  log.append("synthetic", "test", { text: "ї".repeat(600000) });
  const bytes = fs.readFileSync(example);
  expect(bytes.length).toBeGreaterThan(1 << 20);
  expect(await checkAuditRestore(example, fingerprint(bytes))).toEqual({
    ok: true,
    bytes: bytes.length,
    entries: 1,
  });
  expect(fs.readFileSync(example)).toEqual(bytes);
});

test("CLI emits only metadata or fixed reasons, exits nonzero and leaves bytes unchanged", () => {
  const run = (snapshot) =>
    Bun.spawnSync(
      [
        process.execPath,
        "scripts/ops/audit-restore-preflight.mjs",
        "--offline-copy",
        snapshot,
        String(expected.bytes),
        expected.sha256,
      ],
      { stdout: "pipe", stderr: "pipe" },
    );
  const passed = run(copy);
  expect(passed.exitCode).toBe(0);
  expect(JSON.parse(passed.stdout.toString())).toEqual({
    ok: true,
    bytes: content.length,
    entries: 2,
  });
  fs.writeFileSync(copy, JSON.stringify(first) + "\n");
  const before = fs.readFileSync(copy);
  const refused = run(copy);
  expect(refused.exitCode).toBe(1);
  expect(refused.stdout.toString()).not.toContain("synthetic-owner");
  expect(refused.stderr.toString()).toBe("");
  expect(fs.readFileSync(copy)).toEqual(before);
});

test("rejects a hard-linked backup alias and preserves the original", async () => {
  fs.unlinkSync(copy);
  fs.linkSync(source, copy);
  expect(fs.statSync(copy).ino).toBe(fs.statSync(source).ino);
  expect(await checkAuditRestore(copy, expected)).toEqual({
    ok: false,
    reason: "snapshot must be a separate copy, not a hard link",
  });
  expect(fs.readFileSync(source)).toEqual(content);
  expect(fs.readFileSync(copy)).toEqual(content);
});
