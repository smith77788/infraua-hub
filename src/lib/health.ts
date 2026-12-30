/**
 * Стан служби — те, що можна спитати ззовні.
 *
 * Потрібне трьом різним споживачам, і саме тому це окремий модуль, а не рядок
 * у компоненті:
 *
 * - Railway перевіряє живість контейнера й перезапускає його, коли служба не
 *   відповідає;
 * - майбутній Telegram-бот має віддавати зведення, не завантажуючи консоль у
 *   браузері;
 * - людина, яка питає «воно взагалі працює», має отримати відповідь без
 *   відкривання інтерфейсу.
 *
 * Перевірка джерел навмисно не робиться на кожен виклик: healthcheck, який
 * ходить у зовнішній сервіс, перетворює чужу недоступність на власну і
 * викликає перезапуск справної служби. Тому проба вмикається явно
 * (`?probe=1`) і має власний кеш.
 */

export interface SourceProbe {
  source: string;
  ok: boolean;
  /** Мілісекунди до відповіді; `null`, якщо не відповіло. */
  ms: number | null;
  detail: string;
  /**
   * Початок відповіді.
   *
   * Кількість байтів каже, що щось прийшло, і не каже що саме. Для коротких
   * службових відповідей — а `out count` в Overpass саме така — корисніше
   * побачити зміст: проба тоді відповідає не лише «джерело живе», а й на
   * питання, заради якого запит узагалі складений.
   */
  sample?: string;
}

export interface HealthReport {
  status: "ok";
  service: string;
  /** Скільки секунд служба працює. */
  uptimeSeconds: number;
  /**
   * Коміт, з якого зібрано цей процес (`RAILWAY_GIT_COMMIT_SHA`, перші 7
   * знаків). Без нього «чи потрапило в прод» вгадувалось за `uptimeSeconds`:
   * перезапуск без нового коду й новий код виглядали однаково. Поза Railway —
   * поля немає.
   */
  commit?: string;
  now: string;
  /** Результати проби зовнішніх джерел — лише коли її просили. */
  probes?: SourceProbe[];
  /**
   * Чи налаштований бот — самі прапорці, без значень.
   *
   * Мовчазний бот має щонайменше три різні причини, і ззовні вони виглядають
   * однаково: немає токена, немає секрету вебхука, або Telegram перестав
   * доставляти після серії відмов. Перші дві видно звідси; третю — лише в
   * `getWebhookInfo` у самого Telegram.
   *
   * Значень тут немає й бути не може: прапорець каже «задано», а не «що
   * задано». Службовий маршрут, який показує секрет, — це маршрут, який його
   * публікує.
   */
  telegram?: {
    tokenConfigured: boolean;
    webhookSecretConfigured: boolean;
    ownerConfigured: boolean;
  };
}

const startedAt = Date.now();

export function baseReport(service = "infraua-console"): HealthReport {
  const sha = process.env["RAILWAY_GIT_COMMIT_SHA"];
  return {
    status: "ok",
    service,
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    ...(sha ? { commit: sha.slice(0, 7) } : {}),
    now: new Date().toISOString(),
    telegram: {
      tokenConfigured: Boolean(process.env["TELEGRAM_BOT_TOKEN"]),
      webhookSecretConfigured: Boolean(process.env["TELEGRAM_WEBHOOK_SECRET"]),
      ownerConfigured: Boolean(process.env["TELEGRAM_OWNER_ID"]),
    },
  };
}

/** Проба одного джерела: чи відповідає воно і як швидко. */
export async function probe(
  name: string,
  url: string,
  init?: RequestInit,
  timeoutMs = 15_000,
): Promise<SourceProbe> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const ms = Date.now() - started;
    // Тіло читаємо, щоб зафіксувати саме відповідь, а не факт зʼєднання:
    // Overpass під навантаженням віддає HTML зі статусом 200.
    const text = await response.text();
    const looksJson = text.trimStart().startsWith("{") || text.trimStart().startsWith("[");
    return {
      source: name,
      ok: response.ok && looksJson,
      ms,
      detail: response.ok
        ? looksJson
          ? `${text.length} байт JSON`
          : `HTTP ${response.status}, але не JSON — джерело перевантажене`
        : `HTTP ${response.status}`,
      // Обрізаємо: проба має діагностувати, а не переносити дані.
      ...(looksJson && text.length <= 600 ? { sample: text.slice(0, 600) } : {}),
    };
  } catch {
    return {
      source: name,
      ok: false,
      ms: null,
      detail: controller.signal.aborted ? "Час очікування вичерпано" : "Проба недоступна",
    };
  } finally {
    clearTimeout(timer);
  }
}
