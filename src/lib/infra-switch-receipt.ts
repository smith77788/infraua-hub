import { forgetInfraLayersCache } from "./infra-gate";
import { platformFetch, type PlatformResponse } from "./platform-client";
import { ADMIN_ACTIONS, adminKeyboard, renderAdminPanel, type InlineKeyboard } from "./telegram";

function record(body: unknown): Record<string, unknown> | null {
  return typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

/** A write receipt with an unknown audit result admits one read, never a second write. */
export async function reconcileInfraLayersWrite(
  response: PlatformResponse,
  request = platformFetch,
): Promise<{ text: string; keyboard: InlineKeyboard } | null> {
  if (response.ok || response.status !== 409) return null;
  const receipt = record(response.body);
  if (
    receipt?.["code"] !== "infra_layers_audit_unconfirmed" ||
    receipt["stateWriteCompleted"] !== true ||
    receipt["auditConfirmation"] !== "unknown" ||
    receipt["retryable"] !== false
  ) {
    return null;
  }

  forgetInfraLayersCache();
  const warning =
    "⚠️ Запис стану завершився, але аудит не підтверджено. Не повторюйте зміну автоматично.";
  const read = await request("/api/platform/settings/infra-layers", {
    method: "GET",
    cache: "no-store",
    timeoutMs: 3_000,
  });
  const state = read.ok ? record(read.body) : null;
  if (state) {
    const { enabled, permitted, switchedOn } = state;
    if (
      typeof enabled === "boolean" &&
      typeof permitted === "boolean" &&
      typeof switchedOn === "boolean" &&
      enabled === (permitted && switchedOn)
    ) {
      const verified = { enabled, permitted, switchedOn };
      return {
        text: warning + "\n\n" + renderAdminPanel(verified),
        keyboard: adminKeyboard(verified),
      };
    }
  }
  return {
    text: warning + "\n\nПоточний стан не підтверджено. Оновіть панель.",
    keyboard: {
      inline_keyboard: [[{ text: "🔄 Оновити", callback_data: ADMIN_ACTIONS.refresh }]],
    },
  };
}
