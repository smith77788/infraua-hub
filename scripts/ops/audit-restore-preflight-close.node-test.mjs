// Run explicitly: node --experimental-vm-modules --test scripts/ops/audit-restore-preflight-close.node-test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { SourceTextModule, SyntheticModule, createContext } from "node:vm";
import { checkAuditRestore } from "./audit-restore-preflight.mjs";

const source = await fs.readFile(new URL("./audit-restore-preflight.mjs", import.meta.url), "utf8");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const row = {
  seq: 0,
  timestamp: "2026-12-20T00:00:00.000Z",
  actor: "fixture",
  action: "restore-check",
  details: {},
  prev_hash: "0".repeat(64),
};
row.hash = hash([row.seq, row.timestamp, row.actor, row.action, "{}", row.prev_hash].join("|"));
const data = JSON.stringify(row) + "\n";
const anchor = { bytes: Buffer.byteLength(data), sha256: hash(data) };
const privateMarker = "synthetic private filesystem error";

async function fixture(t) {
  const directory = await fs.mkdtemp(path.join(tmpdir(), "audit-restore-cleanup-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const filename = path.join(directory, "snapshot");
  await fs.writeFile(filename, data, { flag: "wx" });
  return filename;
}

async function withFailingClose(filename, readFails) {
  const context = createContext({ Buffer, TextDecoder });
  const mod = new SourceTextModule(source, { context });
  let closes = 0;
  let reads = 0;
  const deps = {
    "node:crypto": { createHash },
    "node:fs": { constants },
    "node:path": { default: path },
    "node:fs/promises": {
      lstat: fs.lstat,
      open: async (...args) => {
        const fd = await fs.open(...args);
        return {
          stat: (...statArgs) => fd.stat(...statArgs),
          read: (...readArgs) => {
            reads++;
            if (readFails) throw Error(privateMarker);
            return fd.read(...readArgs);
          },
          close: async () => {
            closes++;
            await fd.close();
            throw Error(privateMarker);
          },
        };
      },
    },
  };
  await mod.link(async (specifier) => {
    const exports = deps[specifier];
    assert.ok(exports);
    return new SyntheticModule(
      Object.keys(exports),
      function () {
        for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
      },
      { context },
    );
  });
  await mod.evaluate();
  const result = await mod.namespace.checkAuditRestore(filename, anchor);
  assert.equal(reads, 1);
  assert.equal(closes, 1);
  return JSON.parse(JSON.stringify(result));
}

for (const readFails of [false, true]) {
  test(
    readFails
      ? "read and close failure deny safely"
      : "close failure denies after a successful read",
    async (t) => {
      const filename = await fixture(t);
      const result = await withFailingClose(filename, readFails);
      assert.deepEqual(result, { ok: false, reason: "the snapshot could not be read" });
      assert.equal(await fs.readFile(filename, "utf8"), data);
    },
  );
}

test("normal verification returns one entry without writing", async (t) => {
  const filename = await fixture(t);
  assert.deepEqual(await checkAuditRestore(filename, anchor), {
    ok: true,
    bytes: anchor.bytes,
    entries: 1,
  });
  assert.equal(await fs.readFile(filename, "utf8"), data);
});
