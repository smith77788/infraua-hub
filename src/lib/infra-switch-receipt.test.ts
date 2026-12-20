import { expect, test } from "bun:test";
import { reconcileInfraLayersWrite } from "./infra-switch-receipt";
import type { PlatformResponse } from "./platform-client";
import { ADMIN_ACTIONS } from "./telegram";

const typed: PlatformResponse = {
  ok: false,
  status: 409,
  body: {
    code: "infra_layers_audit_unconfirmed",
    stateWriteCompleted: true,
    auditConfirmation: "unknown",
    retryable: false,
  },
};

test("a switch write without an audit receipt gets one uncached read, never another write", async () => {
  const calls: Array<[string, (RequestInit & { timeoutMs?: number }) | undefined]> = [];
  const reconciled = await reconcileInfraLayersWrite(typed, async (path, options) => {
    calls.push([path, options]);
    return {
      ok: true,
      status: 200,
      body: { enabled: false, permitted: false, switchedOn: true },
    };
  });
  expect(calls).toEqual([
    ["/api/platform/settings/infra-layers", { method: "GET", cache: "no-store", timeoutMs: 3_000 }],
  ]);
  expect(reconciled?.text).toContain("аудит не підтверджено");
  expect(reconciled?.text).toContain("Не повторюйте");
  expect(
    reconciled?.keyboard.inline_keyboard
      .flat()
      .some((x) => x.callback_data === ADMIN_ACTIONS.layersOff),
  ).toBe(true);
});

test("an unavailable, malformed or inconsistent read offers refresh only", async () => {
  for (const read of [
    { ok: false, status: 0, body: null },
    { ok: true, status: 200, body: { enabled: true, permitted: false, switchedOn: true } },
    { ok: true, status: 200, body: { enabled: "false", permitted: true, switchedOn: true } },
  ]) {
    let calls = 0;
    const reconciled = await reconcileInfraLayersWrite(typed, async () => {
      calls += 1;
      return read;
    });
    expect(calls).toBe(1);
    expect(reconciled?.text).toContain("Поточний стан не підтверджено");
    expect(reconciled?.keyboard.inline_keyboard.flat().map((x) => x.callback_data)).toEqual([
      ADMIN_ACTIONS.refresh,
    ]);
  }
});

test("authorization errors, legacy errors and incomplete receipts do not trigger a read", async () => {
  for (const mutation of [
    { ...typed, status: 403 },
    { ...typed, status: 500 },
    { ...typed, status: 200, ok: true },
    { ...typed, body: { code: "infra_layers_audit_unconfirmed", retryable: false } },
  ]) {
    const result = await reconcileInfraLayersWrite(mutation, async () => {
      throw new Error("no request expected");
    });
    expect(result).toBeNull();
  }
});
