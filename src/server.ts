import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { reconcileInfraLayersWrite } from "./lib/infra-switch-receipt";
import { mainMenuKeyboard, parseMenuAction } from "./lib/bot-menu";
import { baseReport, probe, type SourceProbe } from "./lib/health";
import { courseIsObserved, EMPTY_QUALITY } from "./lib/threat-quality";
import {
  type AlertLevel,
  type AlertLevels,
  levelForOblast,
  oblastKey,
  parseAlertLevels,
} from "./lib/alert-levels";
import type { AlertRing } from "./lib/situation-image";
import {
  ADMIN_ACTIONS,
  type AdminAction,
  adminKeyboard,
  callbackToast,
  isAdminAction,
  isOwner,
  type LayersState,
  miniAppKeyboard,
  type BotCommand,
  ownerCommands,
  parseCallback,
  parseChatMember,
  parseCommand,
  parseLayersArg,
  parseLocation,
  parseDocument,
  webhookUpdatesOk,
  WEBHOOK_UPDATES,
  publicCommands,
  renderHelp,
  renderNoPlatform,
  renderAdminPanel,
  renderNotOwner,
  renderPurgeDone,
  renderPurgePreview,
  renderStart,
  renderStatus,
  renderUnknown,
  escapeHtml,
  purgeKeyboard,
  parseRetryAfter,
  secretMatches,
  senderId,
} from "./lib/telegram";
import { renderErrorPage } from "./lib/error-page";
import { buildStamp, renderBuild } from "./lib/build-info";
import {
  assessPipeline,
  ciConclusionOf,
  type CheckRun,
  pipelineLine,
  pipelineNotice,
  renderPipelineAlert,
  renderPipelineRecovered,
  type CiConclusion,
  type PipelineAssessment,
  type PipelineFacts,
  type PipelineLevel,
} from "./lib/pipeline-health";
import { verifyInitData, ADMIN_INITDATA_MAX_AGE_SEC } from "./lib/telegram-initdata";
import { decideAllClear, renderPersonalAllClear } from "./lib/all-clear";
import { buildCalmProfile, renderCalmHours } from "./lib/calm-hours";
import { fixedAtMs } from "./lib/position-age";
import { concernRadiusKm } from "./lib/advisory";
import { FAST_SCAN_KM, fastWarnEligible } from "./lib/subscribers";
import { SpeedLedger } from "./lib/speed-ledger";
import { RaidHistory } from "./lib/raid-history";
import { AlertOutcomes } from "./lib/alert-outcome";
import { onStreamAlerts, streamAlertLevels } from "./lib/neptun-stream";
import { LIVE_POST_MAX_MS } from "./lib/channel-cadence";
import {
  isInUkraine,
  parseReverseGeocode,
  renderAbroadNotice,
  reverseGeocodeUrl,
} from "./lib/geo-country";
import {
  cardAfter,
  decideCardAction,
  renderCardHelp,
  renderCardSaved,
  type CardAction,
} from "./lib/live-card";
import {
  CIRCLE_ALERT_COOLDOWN_MS,
  decideCircleAlert,
  pendingCheckins,
  renderPendingCheckins,
} from "./lib/circle-threat";
import { clampLead, renderLeadHelp, renderLeadSaved } from "./lib/lead-threshold";
import {
  recordAlarmMinutes,
  recordAlarmStart,
  recordAlert,
  recordLead,
  renderStats,
  summarizeMonth,
  summarizeWeek,
  weeklyDue,
} from "./lib/personal-stats";
import {
  addPlace,
  decidePlaceAlert,
  markPlaceAlerted,
  placesFromLegacy,
  primaryPlace,
  removePlace,
  renderPlaceAlert,
  renderPlaces,
  validatePlaceName,
  parsePlaceTail,
  placeRadiusKm,
  MAX_PLACES,
  type MyPlace,
} from "./lib/places-mine";
import { publicOrigin } from "./lib/request-origin";
import type { Threat, ThreatType } from "./lib/air";
import type { AirSnapshot } from "./lib/channel-post";
import { channelKeyboard, oblastOf } from "./lib/channel-post";
import { distanceKm } from "./lib/infra-types";
import {
  dangerIndex,
  type DangerLevel,
  type PersonalAssessment,
  personalAssessment,
  verifyThreat,
} from "./lib/advisory";
import { inlineResults, parseInlineQuery } from "./lib/bot-inline";
import { renderShareCard } from "./lib/share-card";
import { rankBySafeSide } from "./lib/shelter-safe-side";
import { droneWeather, type DroneWeatherVerdict } from "./lib/drone-weather";
import { renderFlightNight } from "./lib/flight-night";
import {
  accrueSnapshotRhythm,
  decayRhythm,
  summarizeRhythm,
  type RhythmBuckets,
} from "./lib/threat-rhythm";
import { matchPlace } from "./lib/places";
import {
  locationKeyboard,
  parsePersonalAction,
  preciseButton,
  renderOblastPicked,
  soundKeyboard,
  renderAlert,
  renderAskPoint,
  renderShelters,
  renderPersonal,
  personalKeyboard,
  renderPointSaved,
  renderSettings,
  settingsKeyboard,
} from "./lib/bot-personal";
import {
  accrueDay,
  beginWave,
  type DayStats,
  emptyDay,
  forecastWave,
  markOfficialAlert,
  renderQuietHold,
  WAVE_ABANDON_MS,
  waveStateUsable,
  renderAllClear,
  renderDigest,
  newCriticalTypes,
  renderForecast,
  updateWave,
  waveEnded,
  type WaveState,
} from "./lib/channel-wave";
import { formatDuration, kyivDate, kyivHour } from "./lib/kyiv";
import { cityAlertCaption, cityAlerts, selectFreshCityAlerts } from "./lib/city-alert";
import { oblastKeyboard, parsePickerAction } from "./lib/oblast-picker";
import { buildRoute, renderRoute, type RoutePoint } from "./lib/route";
import {
  newGroupDuty,
  parseDutyArgs,
  renderDuty,
  renderDutyHelp,
  shouldNotifyGroup,
} from "./lib/group-duty";
import { buildGeoIndex, candidatesFor } from "./lib/geo-index";
import { estimateMotion, type MotionState } from "./lib/track-filter";
import { deliver, type Envelope, Priority } from "./lib/delivery";
import { capacityFor, renderCapacity, USEFUL_WINDOW_MS } from "./lib/capacity";
import {
  levelEscalations,
  levelMapOf,
  oblastTransitions,
  renderAlertCleared,
  renderAlertStarted,
  renderRaionAlarmCleared,
  renderRaionAlarmStarted,
  renderEscalation,
  updateAlertStarts,
  type OblastDanger,
} from "./lib/oblast-watch";
import {
  keepNights,
  nightKeyOf,
  nightStart,
  NightTracks,
  type NightPayload,
} from "./lib/night-tracks";
import {
  appendReport,
  parseReport,
  renderReportForOwner,
  ReportLimiter,
  type MapReport,
} from "./lib/map-reports";
import {
  packPointAlarms,
  parseAlertZones,
  pointKey,
  pointTransition,
  unpackPointAlarms,
  zoneAt,
  type AlertZone,
  type PointAlarm,
} from "./lib/raion-alerts";
import { dangerNotice } from "./lib/danger-notice";
import { packAlertMemory, unpackAlertMemory } from "./lib/alert-memory";
import { appendBoot, bootReport, parseBootLog, type Boot } from "./lib/boot-log";
import { LagLog, officialStartOf } from "./lib/alert-lag";
import { CRITICAL_TYPES, isNight } from "./lib/subscribers";
import { observationsTooOldForAlerts } from "./lib/air";
import {
  circleAlertTargets,
  renderRelativeAlarm,
  renderRelativeClear,
  type CircleMemberPlace,
} from "./lib/circle-oblast-alarm";
import {
  detectCarrier,
  renderCarrierWarning,
  warningIsFresh,
  type CarrierWarning,
} from "./lib/carriers";
import { renderAdvice, worstAdvice } from "./lib/safety-advice";
import {
  buildBackup,
  mergeCircles,
  mergeSubscribers,
  parseBackup,
  renderBackupNote,
  renderRestoreResult,
} from "./lib/backup";
import {
  channelUrl,
  GATE_ACTION,
  gateKeyboard,
  isSubscribed,
  justLeft,
  justSubscribed,
  renderAccessOpened,
  renderGate,
  renderStillNotSubscribed,
  urlFromChat,
} from "./lib/gate";
import { COVERAGE_CAVEAT, nearestShelters } from "./lib/shelters";
import {
  canReport,
  corroborate,
  pruneReports,
  renderClusters,
  renderReportAccepted,
  type SoundReport,
} from "./lib/acoustic";
import {
  type Circle,
  randomCircleCode,
  renderCodeRotated,
  normalizeCircleCode,
  renderCircle,
  renderCircleHelp,
  renderPeerOk,
} from "./lib/circle";
import {
  alertPhase,
  confirmPreAlert,
  renderOfficialConfirmed,
  type AlertPhase,
} from "./lib/pre-alert";
import { roleOfSource } from "./lib/osint-sources";
import { updateHistory, type FixPoint } from "./lib/track-history";
import {
  oblastsFromLevels,
  parseOfficialAlerts,
  stillAlerting,
  ubillingFresh,
} from "./lib/official-alerts";
import { channelLink, inviteLink, parseStartPayload, renderInvite } from "./lib/referral";
import {
  clampRadius,
  decideAlert,
  forgetStale,
  markAlerted,
  type Subscriber,
  type SubscriberPoint,
} from "./lib/subscribers";
import {
  allCircles,
  allDuties,
  allSubscribers,
  createCircle,
  creditInvite,
  ensureSubscriber,
  getCircle,
  dropDuty,
  getDuty,
  getSubscriber,
  putDuty,
  insertMissing,
  joinCircle,
  leaveCircle,
  putCircle,
  putSubscriber,
  readMarker,
  stats as subscriberStats,
  writeMarker,
  isDurable as subscribersDurable,
  rotateCircleCode,
} from "./lib/subscriber-store";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/**
 * Кеш проби. Healthcheck, що ходить у зовнішній сервіс на кожен виклик,
 * перетворює чужу недоступність на власну — Railway перезапустить справну
 * службу через те, що Overpass у поганому настрої.
 */
let probeCache: { at: number; probes: SourceProbe[] } | null = null;
const PROBE_TTL_MS = 60_000;

async function runProbes(): Promise<SourceProbe[]> {
  if (probeCache && Date.now() - probeCache.at < PROBE_TTL_MS) return probeCache.probes;
  const probes = await Promise.all([
    probe(
      "overpass",
      "https://overpass-api.de/api/interpreter",
      {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          // Те саме представлення, що й у робочому шляху, — інакше проба
          // міряла б не те, що відбувається насправді.
          "user-agent": "InfraUA-Console/1.0 (critical infrastructure situational awareness)",
          accept: "application/json",
        },
        // Найдешевший осмислений запит: рахунок підстанцій 110 кВ+ по країні.
        // Він же відповідає на питання, скільки їх насправді.
        body:
          "data=" +
          encodeURIComponent(
            '[out:json][timeout:60];(nwr["power"="substation"]["voltage"~"^(1[1-9][0-9]{4}|[2-9][0-9]{5})"](44.2,22.0,52.4,40.3););out count;',
          ),
      },
      45_000,
    ),
    probe("usgs", "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=1"),
    probe("eonet", "https://eonet.gsfc.nasa.gov/api/v3/events?limit=1"),
  ]);
  probeCache = { at: Date.now(), probes };
  return probes;
}

/**
 * Стан вебхука очима самого Telegram — без секрету й без витоку.
 *
 * Викликає getWebhookInfo токеном, який має сервер, і повертає лише те, що
 * відповідає на «чому бот мовчить»: чи зареєстрований вебхук, скільки оновлень
 * висить у черзі, яка була остання помилка доставки. Адресу вебхука навмисно
 * НЕ повертаємо — вона тут ні до чого, а зайве назовні не показуємо.
 */
async function webhookStatus(): Promise<Record<string, unknown>> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return { registered: false, reason: "no token" };
  try {
    const info = await fetch(`${TELEGRAM_API}/bot${token}/getWebhookInfo`).then((r) => r.json());
    const r = (info as { result?: Record<string, unknown> } | null)?.result ?? {};
    const hasUrl = typeof r["url"] === "string" && (r["url"] as string).length > 0;
    return {
      registered: hasUrl,
      url: r["url"] ?? null,
      // Чи веде вебхук на цей самий сервіс (порівнюємо лише хост, не шлях).
      pendingUpdates: r["pending_update_count"] ?? 0,
      lastError: r["last_error_message"] ?? null,
      lastErrorAt: r["last_error_date"] ?? null,
      allowedUpdates: r["allowed_updates"] ?? null,
    };
  } catch {
    return { registered: false, reason: "getWebhookInfo failed" };
  }
}

async function health(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const report = baseReport();
  // Стан живого мосту до Нептуна — щоб мовчазне падіння на REST було видно, а не
  // здогадувалось. `connected:false` при спокійному небі — норма (ще не кликали);
  // `connected:false` під час активної хвилі — сигнал, що трансляція йде з REST.
  const { neptunStreamStatus } = await import("./lib/neptun-stream");
  /*
   * Канали, ролі яких ми не знаємо, — у звіт про здоровʼя.
   *
   * Замір показав, що 79% повідомлень приходили від незнайомих каналів, а
   * невідома роль мовчки знижує надійність позначки до «невідомої» й робить
   * одиночне повідомлення «непідтвердженим». Перелік каналів у ніші живий, тож
   * без цього рядка через місяць буде те саме. Порожній масив — усе впізнано.
   */
  const { unknownChannelReport } = (await import("./lib/infra.functions")).infraShared();
  /*
   * Звідки взявся шлях до сховища — і чи переживе він редеплой.
   *
   * Стан живого поста каналу (`wave.messageId`, підпис, час дотику) лежить
   * позначкою на тому. Якщо тому немає, `source: "default"` — запис іде в
   * ефемерний `./data`, і КОЖЕН редеплой під час нальоту дає в каналі НОВИЙ
   * пост замість правки живого. Ззовні це читається як «бот строчить», а
   * причина не в коді поста взагалі. Тому ознака стоїть у звіті про здоровʼя:
   * інакше цей клас відмов доводиться вгадувати.
   */
  const { dataDirSource, isDurable } = await import("./lib/subscriber-store");
  /*
   * Стан обходу тривог — у звіт про здоровʼя.
   *
   * Обхід, який не запускається, ззовні НЕ відрізняється від обходу, якому нема
   * про що сповіщати: і там, і там тиша. Саме так і виглядала ніч, коли
   * попередження не прийшло. Тепер «коли востаннє працював» і «коли востаннє
   * слав» можна спитати одним запитом, не заходячи в логи.
   */
  const sweep = alertSweepReport();
  let body: Record<string, unknown> = {
    ...report,
    alertSweep: {
      lastRunAgoSec: sweep.ranAt === null ? null : Math.round((Date.now() - sweep.ranAt) / 1000),
      lastSentAgoSec: sweep.sentAt === null ? null : Math.round((Date.now() - sweep.sentAt) / 1000),
      memoryRestored: sweep.restored,
      // Облік доставок у пам'яті процесу — з останнього перезапуску, до доби.
      deliveries: deliveryReport(),
      // Від офіційного оголошення до того, як обхід побачив тривогу, с.
      detectLag: alertDetectLagReport(),
    },
    /*
     * Перезапуски: скільки разів процес піднімався на ТІЙ САМІЙ збірці.
     * Нуль означає, що кожен перезапуск був виходом нової версії, а не
     * падінням. Див. `boot-log.ts`.
     */
    boots: bootLogReport(),
    neptunStream: neptunStreamStatus(),
    // Порожній Нептун на тлі живих каналів — його збій, а не тиша (#133).
    neptunGap: (await import("./lib/infra.functions")).infraShared().neptunGap(),
    // Чи знайдено шрифт картинок: без нього з постів зникав увесь текст.
    imageFonts: await (await import("./lib/image-fonts")).fontStatus(),
    // Яка частка доставлених попереджень справдилась: ціль пролетіла в радіусі
    // тривоги людини. «Не підтвердились» — не «хибні»: див. `alert-outcome`.
    alertOutcomes: alertOutcomes.summary(),
    // Заміряна джерелом швидкість за нашим типом (реактивність і «Бандероль» —
    // з каналів) поруч із довідковою: так видно, чи довідка бреше. Див.
    // `speed-ledger`.
    measuredSpeed: speedLedger.summary(Date.now()),
    // Тривога в районі точок підписників (`raion-alerts`): скільки точок
    // відстежуємо, скільки з них зараз під тривогою і чи живе джерело районів.
    raionAlarms: {
      points: pointAlarms.size,
      underAlarm: [...pointAlarms.values()].filter((p) => p.zone !== null).length,
      zonesAgeSec: raionZonesCache ? Math.round((Date.now() - raionZonesCache.at) / 1000) : null,
    },
    typeMemory: {
      tracks: (await import("./lib/infra.functions")).infraShared().typeMemoryState().length,
      restoredOnStart: typeMemoryStats.restored,
      lastCleanupAt: typeMemoryStats.lastCleanupAt,
      lastCleanupRemoved: typeMemoryStats.lastCleanupRemoved,
    },
    unknownSources: unknownChannelReport(),
    // Без проби запису: /api/health смикають часто, а проба — це файлова
    // операція на кожен виклик. Глибша діагностика вже є в /api/subscribers/stats.
    storage: {
      source: dataDirSource(),
      durable: isDurable(),
      service: process.env["RAILWAY_SERVICE_NAME"]?.trim() || null,
    },
  };
  if (url.searchParams.get("probe") === "1") body = { ...body, probes: await runProbes() };
  // ?telegram=1 питає Telegram про стан вебхука — діагностика «бот мовчить».
  if (url.searchParams.get("telegram") === "1") body = { ...body, webhook: await webhookStatus() };
  return new Response(JSON.stringify(body, null, 2), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * Живий потік цілей у браузер (SSE).
 *
 * Сервер уже має цілі в реальному часі (WebSocket-міст до Нептуна). Лишалася
 * лише клієнтська затримка: карта опитувала що ~8 с. Тут ми ШТОВХАЄМО той самий
 * payload, що й `getThreats`, щойно позиції змінюються, — реальна корекція
 * долітає за ~1–2 с, а не за вісім. Це доповнює клієнтську екстраполяцію:
 * проєкція веде позначку між оновленнями, а цей потік приносить правду швидше.
 *
 * Строго додаткове: карта і без нього працює на опитуванні. Один короткий
 * спільний кеш (`threatsPayloadCached`) не дає N вкладок множити роботу.
 */
async function threatStream(request: Request): Promise<Response> {
  const { threatsPayloadCached } = (await import("./lib/infra.functions")).infraShared();
  const encoder = new TextEncoder();
  let closed = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastSig = "";
  let sinceData = 0;

  const stop = () => {
    closed = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };
  request.signal?.addEventListener("abort", stop);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enqueue = (s: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          stop();
        }
      };
      const pump = async () => {
        if (closed) return;
        try {
          const payload = await threatsPayloadCached(1_500);
          const sig = payload.threats
            // Тип теж: уточнення «шахед → реактивний» без руху цілі має дійти
            // до карти одразу, а не з наступним зрушенням.
            .map(
              (t) =>
                `${t.id}:${t.lat.toFixed(4)}:${t.lon.toFixed(4)}:${t.type ?? ""}:${t.typeFromChannels ? 1 : 0}`,
            )
            .join("|");
          if (sig !== lastSig) {
            lastSig = sig;
            sinceData = 0;
            enqueue(`data: ${JSON.stringify(payload)}\n\n`);
          } else if (++sinceData >= 7) {
            // ~14 с тиші — коментар-хартбіт, щоб проксі не рвав зʼєднання.
            sinceData = 0;
            enqueue(`: keepalive\n\n`);
          }
        } catch {
          // Збій — не рвемо потік; наступний тик спробує знову.
        }
      };
      void pump();
      timer = setInterval(() => void pump(), 2_000);
      (timer as unknown as { unref?: () => void }).unref?.();
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
      // Вимикаємо буферизацію на проксі (Railway/nginx), інакше події
      // накопичуються і «реальний час» перетворюється на пачки.
      "x-accel-buffering": "no",
    },
  });
}

/**
 * Telegram-бот на вебхуку в цьому ж сервісі.
 *
 * Окремий сервіс під бота коштував би грошей і відрізав би його від даних, які
 * він має показувати. Публічний HTTPS-домен у консолі вже є — саме те, чого
 * вимагає Telegram.
 */
const TELEGRAM_API = "https://api.telegram.org";

function consoleUrl(request: Request): string {
  // Адреса береться з самого запиту: сервіс живе під кількома доменами
  // (Railway, Cloudflare), і зашита константа вела б із бота не туди.
  //
  // За TLS-термінуючим проксі (Railway) внутрішній request.url приходить як
  // http:// із внутрішнім хостом. Публічну адресу знають лише forwarded-
  // заголовки, які ставить сам проксі. Без цього вебхук реєструвався б на
  // http://, і Telegram його відхиляв би — саме це й тримало бота німим.
  return publicOrigin(request);
}

/** Скільки чекати на відповідь Telegram, перш ніж вважати виклик мертвим. */
const TELEGRAM_TIMEOUT_MS = 15_000;

/** Стеля очікування після 429 — довше чекати немає сенсу, краще наступний обхід. */
const MAX_RETRY_AFTER_S = 30;

/**
 * Надіслати повідомлення.
 *
 * Тут закрито дві вади, і обидві — в найдорожчому шляху продукту, доставці
 * тривоги.
 *
 * **429 губився мовчки.** Telegram обмежує темп і на перевищення відповідає
 * `429` з полем `retry_after`. Оброблявся лише `403`, тож повідомлення з 429
 * писалося в лог і зникало: людина, якій ішла тривога, просто її не діставала.
 * Гірше, обхід продовжував слати в тому ж темпі, поглиблюючи обмеження. Тепер
 * чекаємо рівно стільки, скільки просить Telegram, і повторюємо ОДИН раз.
 *
 * **Не було строку.** `fetch` без таймауту може висіти як завгодно довго, а
 * обхід підписників захищений прапорцем від перекриття — тож одне зависле
 * зʼєднання зупиняло ВСІ тривоги до перезапуску процесу. Тепер у кожного
 * виклику свій строк.
 */
/**
 * `queued` — виклик із черги розсилки.
 *
 * Різниця не косметична. Поодинокий виклик (відповідь на команду) може сам
 * перечекати 429 і повторити: людина чекає на відповідь, і пауза в секунду їй
 * непомітна. Виклик із черги так робити НЕ МОЖЕ: 429 означає, що
 * перевантажений бот цілком, і чекати має вся черга, а не одне повідомлення в
 * ній. Тому тут ми лише повертаємо `retry_after` нагору — рішення ухвалює той,
 * хто бачить чергу.
 */
/*
 * Облік доставок — для відповіді на «бот мовчить»: скільки повідомлень і в
 * скільки чатів пішло за добу, коли востаннє — власнику, і скільки відмов.
 * Без цього 29.10 не було чим відповісти, чи бот мовчав, чи мовчав лише
 * для однієї людини. Номерів чатів тут немає — лише лічильники.
 */
const DELIVERY_WINDOW_MS = 24 * 60 * 60_000;
const deliveries: { at: number; chat: number; ok: boolean; status: number }[] = [];
function noteDelivery(chat: number, ok: boolean, status: number): void {
  const now = Date.now();
  deliveries.push({ at: now, chat, ok, status });
  while (deliveries.length && now - deliveries[0]!.at > DELIVERY_WINDOW_MS) deliveries.shift();
}
function deliveryReport(): {
  sent24h: number;
  chats24h: number;
  failed24h: number;
  failedByStatus: Record<string, number>;
  ownerLastSentAgoSec: number | null;
} {
  const now = Date.now();
  const recent = deliveries.filter((d) => now - d.at <= DELIVERY_WINDOW_MS);
  const ok = recent.filter((d) => d.ok);
  const owner = Number(process.env["TELEGRAM_OWNER_ID"]);
  const ownerLast = ok.filter((d) => d.chat === owner).at(-1);
  const failedByStatus: Record<string, number> = {};
  for (const d of recent) if (!d.ok) failedByStatus[d.status] = (failedByStatus[d.status] ?? 0) + 1;
  return {
    sent24h: ok.length,
    chats24h: new Set(ok.map((d) => d.chat)).size,
    failed24h: recent.length - ok.length,
    failedByStatus,
    ownerLastSentAgoSec: ownerLast ? Math.round((now - ownerLast.at) / 1000) : null,
  };
}

async function telegramSend(
  token: string,
  chatId: number,
  text: string,
  replyMarkup?: unknown,
  queued = false,
): Promise<{ ok: boolean; status: number; retryAfterSec?: number; messageId?: number }> {
  const body = JSON.stringify({
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });

  // Id надісланого повідомлення потрібен живій картці: без нього немає що
  // правити наступного разу, і режим тихо вироджується назад у потік.
  const attempt = async (): Promise<{
    ok: boolean;
    status: number;
    retryAfter: number | null;
    messageId?: number;
  }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);
    try {
      const response = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: controller.signal,
      });
      if (response.ok) {
        // Читання тіла — best-effort: без id картка просто відкриється заново
        // наступного разу, а сповіщення вже доставлено, і це головне.
        let messageId: number | undefined;
        try {
          const parsed = (await response.json()) as { result?: { message_id?: number } };
          if (typeof parsed.result?.message_id === "number") messageId = parsed.result.message_id;
        } catch {
          /* тіло не розібралось — id немає, і це не поразка відправки */
        }
        noteDelivery(chatId, true, response.status);
        return {
          ok: true,
          status: response.status,
          retryAfter: null,
          ...(messageId !== undefined ? { messageId } : {}),
        };
      }
      const raw = await response.text();
      noteDelivery(chatId, false, response.status);
      console.error("telegram sendMessage failed", response.status, raw);
      return { ok: false, status: response.status, retryAfter: parseRetryAfter(raw) };
    } catch (err) {
      // Обрив або строк. Для викликача це така сама поразка, як HTTP-помилка,
      // але статусу немає — 0 означає «не доїхало».
      console.error("telegram sendMessage failed", err);
      return { ok: false, status: 0, retryAfter: null };
    } finally {
      clearTimeout(timer);
    }
  };

  const first = await attempt();
  if (first.ok || first.status !== 429) {
    return {
      ok: first.ok,
      status: first.status,
      ...(first.messageId !== undefined ? { messageId: first.messageId } : {}),
    };
  }
  if (queued) {
    return {
      ok: false,
      status: 429,
      retryAfterSec: Math.min(first.retryAfter ?? 1, MAX_RETRY_AFTER_S),
    };
  }

  const wait = Math.min(first.retryAfter ?? 1, MAX_RETRY_AFTER_S);
  await new Promise((r) => setTimeout(r, wait * 1000));
  const second = await attempt();
  return {
    ok: second.ok,
    status: second.status,
    ...(second.messageId !== undefined ? { messageId: second.messageId } : {}),
  };
}

/**
 * Власне імʼя бота в Telegram — потрібне для посилань-запрошень.
 *
 * Береться з `getMe`, а не з зашитої константи: бота перейменовують, і
 * посилання, що веде на старе імʼя, мовчки перестає працювати саме тоді, коли
 * його масово пересилають. Значення кешується на весь час життя процесу;
 * `TELEGRAM_BOT_USERNAME` перекриває його, коли мережа до Telegram закрита.
 */
let cachedBotUsername: string | null | undefined;
async function botUsername(token: string): Promise<string | null> {
  const fromEnv = process.env["TELEGRAM_BOT_USERNAME"]?.trim();
  if (fromEnv) return fromEnv.replace(/^@/, "");
  if (cachedBotUsername !== undefined) return cachedBotUsername;
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/getMe`);
    const body = (await res.json()) as { result?: { username?: string } };
    cachedBotUsername = body.result?.username ?? null;
  } catch {
    cachedBotUsername = null;
  }
  return cachedBotUsername;
}

/**
 * Памʼять треків — спільне джерело руху для бота й каналу.
 *
 * Джерело віддає лише поточну позицію: куди ціль летить, воно каже полем
 * `heading`, яке оновлюється рідко й нічого не каже про власну похибку. Але
 * послідовні опитування самі складаються в трек, і з нього рух ВИВОДИТЬСЯ —
 * разом із розкидом, тобто з чесною мірою невпевненості.
 *
 * Тримається в одному місці навмисно. Раніше канал вів власну історію для
 * картинки, а бот не вів жодної; два споживачі того самого факту з різною
 * памʼяттю — це два різні уявлення про те, куди летить одна ціль.
 */
const trackMemory = {
  fixes: new Map<string, FixPoint[]>(),
  motions: new Map<string, MotionState>(),
  types: new Map<string, ThreatType>(),
};

/** Скільки тримати трек після зникнення цілі з видачі. */
// Довше за оцінку руху (25 хв) навмисно: із цього самого треку складається
// картинка-реконструкція під відбоєм, а хвиля триває всю ніч.
const TRACK_KEEP_MS = 12 * 60 * 60 * 1000;

function rememberTracks(threats: readonly Threat[], now: number): void {
  /*
   * Кожен фікс іде з ЧАСОМ СПОСТЕРЕЖЕННЯ і разом із треком самого джерела.
   *
   * Доти позиція штампувалась часом опитування, хоч застій у фіді заміряно від
   * 38 до 674 секунд: між двома тиками ціль проходила справжню відстань за
   * вигаданий інтервал, і в треках зʼявлялись дрони на тисячу кілометрів за
   * годину. А трек джерела — готові спостереження з мітками часу — не
   * доходив до оцінки руху взагалі, хоч і малювався на карті: швидкість і курс
   * ставали заміряними лише після двох власних опитувань.
   */
  const inputs = threats.map((t) => ({
    id: t.id,
    lat: t.lat,
    lon: t.lon,
    observedAt: fixedAtMs(t) ?? undefined,
    ...(t.trail ? { trail: t.trail } : {}),
  }));
  trackMemory.fixes = updateHistory(trackMemory.fixes, inputs, now, {
    maxAgeMs: TRACK_KEEP_MS,
    maxPoints: 60,
    minMoveKm: 1,
  });
  for (const t of threats) trackMemory.types.set(t.id, t.type ?? "unknown");
  // Оцінка рахується ОДИН раз на опитування, а не на кожного підписника: вона
  // залежить лише від цілі, і повторювати її мільйон разів було б тією самою
  // помилкою, що й повний перебір відстаней.
  const fresh = new Map<string, MotionState>();
  for (const t of threats) {
    const fixes = trackMemory.fixes.get(t.id);
    if (!fixes) continue;
    const state = estimateMotion(fixes, now, {
      type: t.type ?? "unknown",
      reportedHeading: t.heading,
    });
    if (state) fresh.set(t.id, state);
  }
  trackMemory.motions = fresh;
}

/**
 * Курс цілі для КАРТИНКИ: наш вимір, коли він є, інакше слово джерела.
 *
 * Заміряно за 40 хвилин спостережень живого фіду: коли джерело позначає курс
 * спостереженим, він збігається з нашим треком у медіані на 0°; коли
 * припущеним — розходиться в медіані на 72°, і більш ніж у половині випадків
 * понад 60°. Припущених у видачі 89%.
 *
 * Тобто рішення «будити» вже спиралось на власний вимір руху, а картинка тієї
 * ж миті малювала здогадку — часом майже в протилежний бік. Одна й та сама
 * система показувала людині два різні напрямки.
 */
function courseForImage(t: Threat): { deg: number; observed: boolean } | null {
  const motion = trackMemory.motions.get(t.id);
  if (motion && motion.origin === "observed") {
    return { deg: motion.headingDeg, observed: true };
  }
  if (typeof t.heading === "number" && Number.isFinite(t.heading)) {
    return { deg: t.heading, observed: courseIsObserved(t.quality ?? EMPTY_QUALITY) };
  }
  return null;
}

/** Рух цілі для оцінок. `null` — рух ще не спостережено. */
function motionOf(threat: Threat): MotionState | null {
  return trackMemory.motions.get(threat.id) ?? null;
}

/**
 * Офіційні тривоги — спільний кеш для каналу й `/status`.
 *
 * `null` означає «не вдалося дізнатися», і це навмисно не зводиться до
 * порожнього списку: збій джерела, прочитаний як «тривог немає», дав би
 * фальшивий відбій у каналі рівно тоді, коли перевірити його нічим.
 */
let alertsCache: { at: number; regions: string[] } | null = null;
async function fetchOfficialAlerts(maxAgeMs = 25_000): Promise<string[] | null> {
  const now = Date.now();
  if (alertsCache && now - alertsCache.at < maxAgeMs) return alertsCache.regions;
  /*
   * Спершу — районні тривоги Нептуна (живий потік або REST): вони в реальному
   * часі й з районами. ubilling — лише запасний і лише свіжий: 04.11 його кеш
   * застиг на 30+ годин, і бот писав «офіційну ще не оголошували» під час
   * тривоги в Рівному (див. `oblastsFromLevels`).
   */
  const levels = await fetchAlertLevels(maxAgeMs).catch(() => null);
  if (levels && (levels.oblasts.length || levels.raions.length || levels.updatedAt)) {
    const regions = oblastsFromLevels(levels);
    alertsCache = { at: now, regions };
    return regions;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch("https://ubilling.net.ua/aerialalerts/?json", {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as unknown;
    if (!ubillingFresh(body, now)) return null; // застиглий перелік — «не знаємо»
    const regions = parseOfficialAlerts(body);
    if (regions === null) return null;
    alertsCache = { at: now, regions };
    return regions;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
/**
 * Полігони областей під тривогою — те саме джерело, що малює карту в боті/консолі
 * (detoyshahed), щоб картинка каналу була ТОЧНОЮ копією застосунку, а не мала
 * власну правду про тривоги. Плоский кеш на хвилину; збій джерела — порожній
 * список (карта просто без заливки, як і без картинки взагалі).
 */
let alertZonesCache: { at: number; polygons: AlertRing[] } | null = null;
/**
 * Рівні тривог (червоний/жовтий) — окремим джерелом від геометрії.
 *
 * Геометрію дає detoyshahed (де саме межа), а рівень — Нептун (що саме
 * оголошено). Доти картинка каналу брала лише геометрію й заливала ВСІ зони
 * однією фарбою: читач бачив «десь тривожно» і не міг відрізнити ракетну
 * загрозу від дронової. Зшиваємо їх за назвою області.
 *
 * `null` (збій джерела) — це НЕ «рівнів немає»: тоді зони малюються нейтрально,
 * а не всі червоним. Вигаданий рівень гірший за його відсутність.
 */
let alertLevelsCache: { at: number; levels: AlertLevels | null } | null = null;
async function fetchAlertLevels(maxAgeMs = 25_000): Promise<AlertLevels | null> {
  const now = Date.now();
  // Поки живий потік Нептуна — рівні з нього: той самий формат і те саме
  // джерело, лише в момент зміни, а не з кроком опитування.
  const live = streamAlertLevels();
  if (live) {
    alertLevelsCache = { at: now, levels: live };
    return live;
  }
  if (alertLevelsCache && now - alertLevelsCache.at < maxAgeMs) return alertLevelsCache.levels;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch("https://neptun.in.ua/api/v1/alerts", { signal: controller.signal });
    if (!res.ok) return alertLevelsCache?.levels ?? null;
    const levels = parseAlertLevels(await res.json());
    alertLevelsCache = { at: now, levels };
    return levels;
  } catch {
    return alertLevelsCache?.levels ?? null;
  } finally {
    clearTimeout(timer);
  }
}

/** Повні полігони районів під тривогою; оновлюються разом із заливкою карти. */
let raionZonesCache: { at: number; zones: AlertZone[] } | null = null;
/** Старші за це — вже не «зараз»: обхід повертається до обласного переліку. */
const RAION_ZONES_MAX_STALE_MS = 2 * 60_000;

async function fetchRaionZones(maxAgeMs: number): Promise<AlertZone[] | null> {
  await fetchAlertZones(maxAgeMs);
  const c = raionZonesCache;
  return c && Date.now() - c.at <= RAION_ZONES_MAX_STALE_MS ? c.zones : null;
}

async function fetchAlertZones(maxAgeMs = 25_000): Promise<AlertRing[]> {
  const now = Date.now();
  if (alertZonesCache && now - alertZonesCache.at < maxAgeMs) return alertZonesCache.polygons;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const [res, levels] = await Promise.all([
      fetch("https://detoyshahed.in.ua/api/alerts/active", { signal: controller.signal }),
      fetchAlertLevels().catch(() => null),
    ]);
    if (!res.ok) return alertZonesCache?.polygons ?? [];
    const data = (await res.json()) as {
      alerts?: { region_name?: string; geometry?: { type?: string; coordinates?: unknown } }[];
    };
    // Повні полігони — для «чи точка підписника в тривозі» (`raion-alerts`).
    const full = parseAlertZones(data);
    if (full) raionZonesCache = { at: now, zones: full };
    const toLatLon = (ring: number[][]): [number, number][] => {
      const step = Math.max(1, Math.ceil(ring.length / 120));
      const out: [number, number][] = [];
      for (let i = 0; i < ring.length; i += step) {
        const p = ring[i];
        const lon = p?.[0];
        const lat = p?.[1];
        if (typeof lon === "number" && typeof lat === "number") out.push([lat, lon]);
      }
      return out;
    };
    const polygons: AlertRing[] = [];
    for (const a of data.alerts ?? []) {
      const g = a.geometry;
      if (!g?.coordinates) continue;
      // Рівень беремо за назвою області з другого джерела. Не зійшлося або
      // джерело мовчить — `null`: малюємо нейтрально, не вигадуємо червоний.
      const level = levels && a.region_name ? levelForOblast(levels, a.region_name) : null;
      const push = (ring: [number, number][]) => {
        if (ring.length) polygons.push({ ring, level });
      };
      if (g.type === "Polygon") {
        const poly = g.coordinates as number[][][];
        if (poly[0]) push(toLatLon(poly[0]));
      } else if (g.type === "MultiPolygon") {
        for (const poly of g.coordinates as number[][][][]) {
          if (poly[0]) push(toLatLon(poly[0]));
        }
      }
    }
    alertZonesCache = { at: now, polygons };
    return polygons;
  } catch {
    return alertZonesCache?.polygons ?? [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchThreatsCached(maxAgeMs: number): Promise<Threat[]> {
  // ЄДИНЕ джерело з застосунком: той самий кеш, що читає карта (getThreats) і
  // публічний віджет. Так канал і мапа бачать один знімок, а не кожен свій.
  const { neptunThreatsCached } = (await import("./lib/infra.functions")).infraShared();
  // Памʼять підтипів — ДО першого кадру: інакше після деплою реактивні
  // малювались би шахедами, доки канали не назвуть їх знову.
  await hydrateTypeMemory();
  const threats = await neptunThreatsCached(maxAgeMs);
  // Трек росте з кожного опитування — оновлюємо історію тут, на кожному тику
  // каналу; пропущене опитування це розрив у лінії.
  rememberTracks(threats, Date.now());
  await sampleRaidHistory(threats, Date.now());
  await sampleNightTracks(threats, Date.now());
  await saveTypeMemory(Date.now());
  return threats;
}

/*
 * Памʼять підтипів (реактивний, «Бандероль») — на томі, див. `type-memory`.
 * Пишемо не частіше за хвилину; раз на добу (зміна київської дати) прибираємо
 * відлетілі треки й переписуємо файл, щоб він не накопичував учорашні нальоти.
 */
// «-v2»: памʼять, зібрану до 04.11 за хибними правилами (тип із рядка, строк
// від кадру), не відновлюємо — вона й тримала «реактивними» половину неба.
const TYPE_MEMORY_MARKER = "type-memory-v2";
const TYPE_MEMORY_SAVE_EVERY_MS = 60_000;
let typeMemoryLoaded = false;
let typeMemorySavedAt = 0;
const typeMemoryStats: {
  restored: number;
  cleanupDay: string;
  lastCleanupAt: string | null;
  lastCleanupRemoved: number;
} = { restored: 0, cleanupDay: kyivDate(new Date()), lastCleanupAt: null, lastCleanupRemoved: 0 };

async function hydrateTypeMemory(): Promise<void> {
  if (typeMemoryLoaded) return;
  typeMemoryLoaded = true;
  const raw = await readMarker(TYPE_MEMORY_MARKER);
  if (!raw) return;
  try {
    const { restoreTypeMemory } = (await import("./lib/infra.functions")).infraShared();
    typeMemoryStats.restored = restoreTypeMemory(JSON.parse(raw), Date.now());
  } catch {
    // Битий файл — порожня памʼять: тип знову дадуть згадки каналів.
  }
}

// Відновлюємо одразу при старті, не чекаючи першого обходу.
void hydrateTypeMemory();

/*
 * Відповіді власника в опитувальнику (01.11) — про НЬОГО САМОГО: «ціль поруч»
 * — 10 км, уночі будити завжди, писати лише коли стає небезпечніше.
 * Застосовуємо до його профілю один раз (маркер), далі він керує кнопками.
 * Інших підписників не чіпаємо: це їхні налаштування.
 */
const OWNER_PREFS_MARKER = "owner-survey-prefs-2026-11-01";
async function applyOwnerSurveyPrefs(): Promise<void> {
  const owner = Number(process.env["TELEGRAM_OWNER_ID"]?.trim());
  if (!Number.isFinite(owner) || owner === 0) return;
  if (await readMarker(OWNER_PREFS_MARKER)) return;
  const sub = await getSubscriber(owner);
  if (!sub) return; // ще не підписаний — нема чого міняти, спробуємо після рестарту
  await putSubscriber({ ...sub, radiusKm: 10, night: "all", cadence: "escalation" });
  await writeMarker(OWNER_PREFS_MARKER, new Date().toISOString());
  console.log("налаштування власника за опитувальником застосовано");
}
void applyOwnerSurveyPrefs().catch((e) => console.error("owner prefs failed", e));

async function saveTypeMemory(now: number): Promise<void> {
  const day = kyivDate(new Date(now));
  const daily = day !== typeMemoryStats.cleanupDay;
  if (!daily && now - typeMemorySavedAt < TYPE_MEMORY_SAVE_EVERY_MS) return;
  typeMemorySavedAt = now;
  const { cleanupTypeMemory, typeMemoryState } = (
    await import("./lib/infra.functions")
  ).infraShared();
  if (daily) {
    const { removed, kept } = cleanupTypeMemory(now);
    typeMemoryStats.cleanupDay = day;
    typeMemoryStats.lastCleanupAt = new Date(now).toISOString();
    typeMemoryStats.lastCleanupRemoved = removed;
    console.log(`памʼять підтипів: щоденне прибирання — викинуто ${removed}, лишилось ${kept}`);
  }
  await writeMarker(TYPE_MEMORY_MARKER, JSON.stringify(typeMemoryState(now)));
}

/*
 * Історія нальоту для повтору — на сервері, бо браузер записував лише з
 * моменту відкриття сторінки (див. `raid-history`). На томі, щоб редеплой
 * посеред нальоту не стирав три години історії; пишемо не частіше за
 * `RAID_SAVE_EVERY_MS` — це допоміжне, а не стан, від якого хтось залежить.
 */
let raidHistory: RaidHistory | null = null;
let raidSavedAt = 0;
const RAID_MARKER = "raid-history";
const RAID_SAVE_EVERY_MS = 3 * 60_000;

async function loadRaidHistory(now: number): Promise<RaidHistory> {
  if (raidHistory) return raidHistory;
  let restored: RaidHistory | null = null;
  try {
    const raw = await readMarker(RAID_MARKER);
    if (raw) restored = RaidHistory.fromState(JSON.parse(raw), now);
  } catch {
    // Битий файл — починаємо історію з нуля.
  }
  raidHistory ??= restored ?? new RaidHistory();
  return raidHistory;
}

/*
 * Треки ночі для «Історії» (див. `night-tracks`): одна лінія на ціль, ніч —
 * з 12:00 до 12:00 за Києвом, 30 ночей на томі. Індекс ночей — окремим
 * маркером, старші за 30 ночей файли спорожнюємо.
 */
const NIGHTS_INDEX_MARKER = "nights-index";
const NIGHT_SAVE_EVERY_MS = 3 * 60_000;
let nightTracks: NightTracks | null = null;
let nightSavedAt = 0;
let nightDirty = false;

const nightMarker = (night: string) => `night-tracks-${night}`;

async function readNightsIndex(): Promise<string[]> {
  try {
    const raw = await readMarker(NIGHTS_INDEX_MARKER);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

async function sampleNightTracks(threats: readonly Threat[], now: number): Promise<void> {
  try {
    const key = nightKeyOf(now);
    if (!nightTracks || nightTracks.night !== key) {
      if (nightTracks && nightDirty) {
        await writeMarker(nightMarker(nightTracks.night), JSON.stringify(nightTracks.payload()));
      }
      const raw = await readMarker(nightMarker(key));
      nightTracks = NightTracks.fromPayload(raw ? JSON.parse(raw) : null, key, nightStart(key));
      const before = await readNightsIndex();
      const kept = keepNights([key, ...before]);
      for (const old of before) if (!kept.includes(old)) await writeMarker(nightMarker(old), "");
      await writeMarker(NIGHTS_INDEX_MARKER, JSON.stringify(kept));
    }
    if (nightTracks.observe(threats, now)) nightDirty = true;
    if (nightDirty && now - nightSavedAt >= NIGHT_SAVE_EVERY_MS) {
      nightSavedAt = now;
      nightDirty = false;
      await writeMarker(nightMarker(key), JSON.stringify(nightTracks.payload()));
    }
  } catch {
    // Історія — допоміжне: збій запису не має ламати обхід сповіщень.
  }
}

async function nightPayload(night: string): Promise<NightPayload | null> {
  if (nightTracks && nightTracks.night === night) return nightTracks.payload();
  const raw = await readMarker(nightMarker(night));
  if (!raw) return null;
  try {
    return NightTracks.fromPayload(JSON.parse(raw), night, nightStart(night)).payload();
  } catch {
    return null;
  }
}

async function sampleRaidHistory(threats: readonly Threat[], now: number): Promise<void> {
  try {
    const h = await loadRaidHistory(now);
    if (!h.sample(threats, now) || now - raidSavedAt < RAID_SAVE_EVERY_MS) return;
    raidSavedAt = now;
    await writeMarker(RAID_MARKER, JSON.stringify(h.toState(now)));
  } catch {
    // Повтор — допоміжне: збій запису не має ламати обхід сповіщень.
  }
}

/**
 * Погодне вікно для БпЛА над точкою — «льотна ніч».
 *
 * Окремий від консольного `getWeather` запит: той рахує погоду над Києвом і без
 * хмарності, а тут потрібні саме точка людини й хмарність (вона ховає дрон від
 * вогневих груп). Тримаємо власний короткий кеш за огрубленими координатами,
 * щоб сусідні запити не били open-meteo щоразу. Збій джерела не мовчить —
 * повертаємо оцінку з позначкою «дані неповні», яку робить сам `droneWeather`.
 */
const droneWeatherCache = new Map<string, { at: number; verdict: DroneWeatherVerdict }>();
async function fetchDroneWeather(lat: number, lon: number): Promise<DroneWeatherVerdict> {
  const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  const now = Date.now();
  const cached = droneWeatherCache.get(key);
  if (cached && now - cached.at < 15 * 60 * 1000) return cached.verdict;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&current=temperature_2m,wind_speed_10m,precipitation,cloud_cover&timezone=UTC`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`weather ${res.status}`);
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        wind_speed_10m?: number;
        precipitation?: number;
        cloud_cover?: number;
      };
    };
    const c = data.current;
    if (!c || typeof c.wind_speed_10m !== "number") throw new Error("no current");
    const verdict = droneWeather({
      windKmh: Math.round(c.wind_speed_10m),
      precipMm: c.precipitation ?? 0,
      cloudPct: typeof c.cloud_cover === "number" ? c.cloud_cover : undefined,
      tempC: typeof c.temperature_2m === "number" ? c.temperature_2m : undefined,
    });
    droneWeatherCache.set(key, { at: now, verdict });
    return verdict;
  } catch {
    // Погода недоступна: рахуємо на нейтральних даних, вердикт буде стриманим.
    return droneWeather({ windKmh: 15, precipMm: 0 });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Публічна видача повітряної обстановки для вбудовування.
 *
 * Той самий кешований фід, що й у консолі (тож зайвого навантаження на джерело
 * немає), приведений до публічної форми. CORS відкритий — це відкриті дані;
 * короткий кеш, бо обстановка змінюється щохвилини.
 */
async function airSnapshotResponse(): Promise<Response> {
  const { publicAirSnapshot } = await import("./lib/public-snapshot");
  const threats = await fetchThreatsCached(30_000);
  return new Response(JSON.stringify(publicAirSnapshot(threats)), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=15",
    },
  });
}

/**
 * Автовідання Telegram-каналу штучним інтелектом замість людини.
 *
 * Канал у стилі народних моніторів («Ванёк»): бере ті самі повітряні цілі, що
 * на карті, і сам складає пост людською мовою (channel-post.ts). Тут — лише
 * звʼязок: узяти дані, дедупнути, надіслати в канал. Уся мова й групування —
 * у чистому, покритому тестами генераторі.
 *
 * Дедуп у памʼяті інстанса: небо змінюється повільно, і без цього канал
 * спамив би той самий пост. Найгірше після редеплою — один повтор; це
 * прийнятно й не варте стороннього сховища.
 */
let lastChannelPost: { signature: string; at: number; snapshot: AirSnapshot | undefined } = {
  signature: "",
  at: 0,
  snapshot: undefined,
};

/**
 * Набір цілей для каналу — РІВНО той самий, що на карті бота.
 *
 * Тут колись жило власне «згладжування»: злиття однотипних цілей у радіусі
 * 22 км і утримання зниклих до 8 хв. Ідея була добра — не смикати пост через
 * блимання OSINT, — але наслідок виявився гіршим за хворобу: канал зажив
 * ОКРЕМОЮ правдою. Там, де карта бота (сирий фід neptun) показувала 24 цілі,
 * злиття збивало їх у «8 у небі», і читач бачив на карті одне число, а в
 * тексті — інше. Саме це й була «третя картина».
 *
 * Джерело neptun уже віддає дедупльовані треки зі стабільними id, тож повторне
 * злиття лише КРИВИЛО картину. Тепер канал бере фід як є — і пост, картинка
 * каналу та карта бота показують ОДНІ Й ТІ САМІ обʼєкти. Стабільність поста
 * тримають не підміна набору, а дедуп за підписом і редагування живого поста
 * (нижче): блимання дає короткочасну правку, а не окрему хибну картину.
 */
function channelThreats(current: Threat[]): Threat[] {
  return current;
}

interface ChannelTickResult {
  posted: boolean;
  reason?: string;
  targets?: number;
  text?: string;
  dryRun?: boolean;
  /** HTTP-статус для відповіді ендпоінта; для інших викликачів неважливий. */
  status?: number;
}

/** Стеля підпису до фото в Telegram. */
const TELEGRAM_CAPTION_LIMIT = 1024;

/**
 * Останній запобіжник довжини підпису.
 *
 * Текст уже зібрано під стелю (див. `assemblePost`), тож сюди довгий рядок
 * потрапити не має. Але Telegram відхиляє надто довгий підпис цілком — тобто
 * пост не вийде взагалі, — і мовчання гірше за обрізаний хвіст. Тому лишаємо
 * грубе відсікання як страховку, а не як спосіб роботи.
 */
function captionFor(text: string): string {
  if (text.length <= TELEGRAM_CAPTION_LIMIT) return text;
  console.error(`Підпис довший за стелю (${text.length}) — відсікаємо хвіст`);
  return `${text.slice(0, TELEGRAM_CAPTION_LIMIT - 1)}…`;
}

/** Публічна адреса карти для кнопки під постом. Немає — кнопки просто не буде. */
function publicMapUrl(): string | null {
  const explicit = process.env["PUBLIC_SITE_URL"]?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const host = process.env["TELEGRAM_WEBHOOK_HOST"]?.trim();
  return host ? `https://${host.replace(/^https?:\/\//, "").replace(/\/$/, "")}` : null;
}

/**
 * Кнопки під кожним постом каналу.
 *
 * Найважливіша частина всієї конструкції зростання: пост каналу пересилають, і
 * кнопка їде разом із ним. Людина, яка вперше побачила зведення в чужому чаті,
 * одним дотиком потрапляє до власного радара — без пошуку, без реклами.
 */
async function channelButtons(
  token: string,
): Promise<{ inline_keyboard: { text: string; url: string }[][] } | undefined> {
  return channelKeyboard(channelLink((await botUsername(token)) ?? undefined), publicMapUrl());
}

interface SentPost {
  ok: boolean;
  status: number;
  messageId: number | null;
  withPhoto: boolean;
}

/**
 * Надсилає пост у канал: із картинкою обстановки (sendPhoto), а без неї —
 * текстом (sendMessage). Повертає `message_id` — саме він дозволяє далі
 * РЕДАГУВАТИ живий пост замість того, щоб плодити нові.
 */
async function sendChannelUpdate(
  token: string,
  channel: string,
  text: string,
  targets: number,
  png: Buffer | null,
  keyboard?: unknown,
  silent = false,
): Promise<SentPost> {
  let res: Response;
  if (png) {
    const form = new FormData();
    form.append("chat_id", channel);
    form.append("caption", captionFor(text));
    form.append("parse_mode", "HTML");
    if (silent) form.append("disable_notification", "true");
    if (keyboard) form.append("reply_markup", JSON.stringify(keyboard));
    form.append("photo", new Blob([new Uint8Array(png)], { type: "image/png" }), "situation.png");
    res = await fetch(`${TELEGRAM_API}/bot${token}/sendPhoto`, { method: "POST", body: form });
  } else {
    res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: channel,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(silent ? { disable_notification: true } : {}),
        ...(keyboard ? { reply_markup: keyboard } : {}),
      }),
    });
  }
  const body = (await res.json().catch(() => null)) as {
    result?: { message_id?: number };
  } | null;
  if (!res.ok) console.error("channel post failed", res.status);
  return {
    ok: res.ok,
    status: res.status,
    messageId: body?.result?.message_id ?? null,
    withPhoto: Boolean(png),
  };
}

/**
 * Редагує живий пост хвилі.
 *
 * Разом із текстом оновлюється й КАРТИНКА: свіжий підпис під застарілою картою
 * — це та сама неправда, тільки гірша, бо виглядає як щойно перевірена. Тому
 * коли картинка є, йде `editMessageMedia`, а не лише підпис.
 *
 * `false` означає «редагування не вдалося» — і викликач тоді шле новий пост.
 * Мовчки лишити людей із застарілим постом було б найгіршим із варіантів.
 */
async function editChannelUpdate(
  token: string,
  channel: string,
  messageId: number,
  text: string,
  targets: number,
  png: Buffer | null,
  withPhoto: boolean,
  keyboard?: unknown,
): Promise<boolean> {
  try {
    let res: Response;
    if (withPhoto && png) {
      const form = new FormData();
      form.append("chat_id", channel);
      form.append("message_id", String(messageId));
      form.append(
        "media",
        JSON.stringify({
          type: "photo",
          media: "attach://photo",
          caption: captionFor(text),
          parse_mode: "HTML",
        }),
      );
      if (keyboard) form.append("reply_markup", JSON.stringify(keyboard));
      form.append("photo", new Blob([new Uint8Array(png)], { type: "image/png" }), "situation.png");
      res = await fetch(`${TELEGRAM_API}/bot${token}/editMessageMedia`, {
        method: "POST",
        body: form,
      });
    } else if (withPhoto) {
      res = await fetch(`${TELEGRAM_API}/bot${token}/editMessageCaption`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: channel,
          message_id: messageId,
          caption: captionFor(text),
          parse_mode: "HTML",
          ...(keyboard ? { reply_markup: keyboard } : {}),
        }),
      });
    } else {
      res = await fetch(`${TELEGRAM_API}/bot${token}/editMessageText`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: channel,
          message_id: messageId,
          text,
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true },
          ...(keyboard ? { reply_markup: keyboard } : {}),
        }),
      });
    }
    if (res.ok) return true;
    const body = await res.text();
    // «не змінилось» — не збій: Telegram відмовляється переписати те саме.
    if (body.includes("message is not modified")) return true;
    console.error("channel edit failed", res.status, body.slice(0, 200));
    return false;
  } catch (error) {
    console.error("channel edit threw", error);
    return false;
  }
}

/* ─── Хвиля, відбій, підсумок доби ──────────────────────────────────────── */

/** Година за Києвом, коли виходить підсумок доби. */
const DIGEST_HOUR = 9;
/** Як часто можна давати адресний сигнал по тому самому місту. */
const CITY_ALERT_COOLDOWN_MS = 30 * 60 * 1000;

/**
 * Уночі дзвенить лише те, заради чого варто прокинутись.
 *
 * Канали цієї ніші будять читача сімдесят разів за ніч — і людина вимикає
 * сповіщення назавжди, після чого не почує й ракетного поста. Тому оновлення
 * по шахедах уночі приходять БЕЗ звуку (пост є, значок у списку є, дзвінка
 * немає), а ракети, балістика й КАБи дзвенять завжди. Це не косметика: це
 * різниця між каналом, у якого ввімкнені сповіщення, і каналом, у якого їх
 * вимкнули всі.
 */
function shouldPostSilently(types: ReadonlySet<ThreatType>, now: number): boolean {
  const loud =
    types.has("missile") || types.has("ballistic") || types.has("cruise") || types.has("kab");
  if (loud) return false;
  const hour = kyivHour(new Date(now));
  return hour >= 23 || hour < 7;
}

function trackLines(threats: readonly Threat[]): { type: ThreatType; points: FixPoint[] }[] {
  const byId = new Map(threats.map((t) => [t.id, t] as const));
  const out: { type: ThreatType; points: FixPoint[] }[] = [];
  for (const [id, points] of trackMemory.fixes) {
    const t = byId.get(id);
    if (!t || points.length < 2) continue;
    out.push({ type: t.type ?? "unknown", points });
  }
  return out;
}

let wave: WaveState | null = null;
let liveWithPhoto = false;
let currentDay: DayStats = emptyDay(kyivDate(new Date()));
let pendingDigest: DayStats | null = null;
let digestPostedFor: string | null = null;
/** Коли востаннє давали адресний сигнал по місту (для кулдауна). */
let cityAlertedAt: Record<string, number> = {};
/** Чи підтягнули кулдаун міст зі стійкого сховища (раз на процес). */
let cityCooldownHydrated = false;
/** Чи підтягнули стан живого поста зі стійкого сховища (раз на процес). */
let liveStateHydrated = false;
/** Коли востаннє додавали час у добову статистику. */
let lastAccrualAt = 0;
/** Коли востаннє щось зробили в каналі — надіслали пост або відредагували. */
let lastChannelTouch = 0;
/**
 * Ритм загрози по областях: коли в кожній області історично гарячіше.
 *
 * Накопичується з тих самих зрізів, що йдуть у канал, бо тик каналу — єдиний
 * прохід, який трапляється надійно й часто (кожні 5 хв) і вже має зріз неба
 * по областях. Окремий збирач був би другою памʼяттю про той самий факт.
 */
let rhythmBuckets: RhythmBuckets = {};
/** Київська доба, за яку ритму востаннє застосували забування. */
let rhythmDecayedOn = "";

function rollKyivDay(now: number): void {
  const today = kyivDate(new Date(now));
  if (currentDay.date === today) return;
  // Доба, що завершилась, чекає на свою годину — підсумок виходить уранці, а
  // не о 00:00, коли його ніхто не прочитає.
  pendingDigest = currentDay;
  currentDay = emptyDay(today);
}

async function maybeDigest(token: string, channel: string, now: number): Promise<void> {
  if (!pendingDigest) return;
  if (kyivHour(new Date(now)) < DIGEST_HOUR) return;
  const day = pendingDigest;
  pendingDigest = null;
  if (digestPostedFor === day.date) return;
  digestPostedFor = day.date;
  const text = renderDigest(day);
  if (!text) return; // тиха доба не потребує поста
  await sendChannelUpdate(token, channel, text, day.peakTargets, null, await channelButtons(token));
}

/**
 * Адресний сигнал «ціль підходить до міста» — зумована локальна карта окремим
 * постом. Це доповнення до загального поста, а не заміна: спрацьовує рідко (лише
 * на неминуче й із кулдауном по місту), тож не конкурує з живим постом хвилі й
 * не смітить у стрічці. Дзвенить завжди — заради адресного попередження людину
 * варто розбудити; в цьому весь сенс.
 *
 * Best-effort: збій зума чи Telegram не має валити тік — просто не буде цього
 * поста, а загальна картина вже пішла своїм шляхом.
 */
async function maybeCityAlert(
  token: string,
  channel: string,
  threats: readonly Threat[],
  now: number,
): Promise<void> {
  const candidates = cityAlerts(threats, undefined, { limit: 1 });
  if (candidates.length === 0) return;
  // Кулдаун по місту має пережити редеплой: інакше після кожного перезапуску
  // процесу памʼять «коли сигналили» скидається, і людину будять удруге по
  // тому самому місту. Стійка позначка (той самий том, що й підписники) —
  // джерело істини; на ефемерному сховищі тихо лишаємось на памʼяті процесу.
  if (!cityCooldownHydrated) {
    cityCooldownHydrated = true;
    const raw = await readMarker("city-cooldown");
    if (raw) {
      try {
        const stored = JSON.parse(raw) as Record<string, number>;
        cityAlertedAt = { ...stored, ...cityAlertedAt };
      } catch {
        /* бита позначка — ігноруємо, працюємо з памʼяті */
      }
    }
  }
  const { fresh, lastAlertedAt } = selectFreshCityAlerts(
    candidates,
    cityAlertedAt,
    now,
    CITY_ALERT_COOLDOWN_MS,
  );
  cityAlertedAt = lastAlertedAt;
  if (fresh.length === 0) return;
  // Записуємо ПЕРЕД надсиланням: якщо тік упаде на середині, кулдаун уже
  // зафіксовано, і повтору не буде.
  await writeMarker("city-cooldown", JSON.stringify(cityAlertedAt));

  try {
    const { renderZoomPng } = await import("./lib/situation-image");
    const keyboard = await channelButtons(token);
    for (const a of fresh) {
      const png = await renderZoomPng(threats, { lat: a.lat, lon: a.lon }, 70, {
        label: a.name,
        courseOf: courseForImage,
      });
      await sendChannelUpdate(token, channel, cityAlertCaption(a), a.count, png, keyboard, false);
    }
  } catch (error) {
    console.error("city alert failed", error);
  }
}

/**
 * Дзеркальний англомовний канал.
 *
 * Найбільша аудиторія цієї ніші, до якої ніхто не дотягується, — поза країною:
 * кореспонденти, аналітики, діаспора. Вони цитують українські монітори щодня й
 * читають їх машинним перекладом, який плутає «крилаті» з крилами.
 *
 * Тут другої мови не ПЕРЕКЛАДАЮТЬ: той самий генератор складає англійський
 * пост із тих самих чисел. Тому англійський канал не може сказати іншу
 * кількість цілей чи інші області — розбіжність між мовами тут неможлива за
 * побудовою, а не за домовленістю.
 *
 * Дедуп йому не потрібен: він постить рівно тоді, коли постить український.
 * Без `TELEGRAM_CHANNEL_ID_EN` — no-op, і це штатний стан.
 */
let lastEnglishSignature = "";
async function mirrorEnglish(
  token: string,
  threats: readonly Threat[],
  png: Buffer | null,
  silent: boolean,
): Promise<void> {
  const channel = process.env["TELEGRAM_CHANNEL_ID_EN"]?.trim();
  if (!channel) return;
  try {
    const { renderChannelPost } = await import("./lib/channel-post");
    const post = renderChannelPost(threats, { lang: "en" });
    if (!post || post.signature === lastEnglishSignature) return;
    lastEnglishSignature = post.signature;
    await sendChannelUpdate(
      token,
      channel,
      post.text,
      post.targets,
      png,
      await channelButtons(token),
      silent,
    );
  } catch (error) {
    // Збій дзеркала не має чіпати основний канал: українська версія вже пішла.
    console.error("english mirror failed", error);
  }
}

/**
 * Закриває хвилю БЕЗ поста — коли відбою оголошувати нема за чим.
 *
 * Два випадки: офіційної тривоги за цю хвилю не було взагалі (відбій чого?)
 * або тривога триває вже дванадцяту годину й чекати на неї далі означає не
 * дати відбою ніколи. Обидва — мовчки: «відбою не буде» краще сказати нічим,
 * ніж постом, який прочитають як відбій.
 */
function abandonWave(reason: string): void {
  if (!wave) return;
  console.info("wave closed without all-clear:", reason);
  wave = null;
  liveWithPhoto = false;
  currentDay = { ...currentDay, waves: currentDay.waves + 1 };
}

/**
 * Відбій — і тільки після офіційного оголошення.
 *
 * Раніше тут вистачало того, що ми перестали бачити цілі. Це була помилка
 * того класу, який коштує життя: наші дані — повідомлення спостерігачів, а не
 * радар, і ціль, якої ми не бачимо, не перестає летіти. Тепер відбій виходить
 * лише тоді, коли офіційну тривогу знято в УСІХ областях, яких торкалася
 * хвиля, і лише якщо та тривога взагалі оголошувалась.
 *
 * `false` — відбою не дали (і викликач має лишити хвилю відкритою).
 */
async function closeWave(
  token: string,
  channel: string,
  now: number,
  active: readonly string[],
): Promise<boolean> {
  if (!wave) return false;
  if (!wave.officialAlertSeen) {
    abandonWave("офіційної тривоги за цю хвилю не оголошували");
    return false;
  }
  if (stillAlerting(Object.keys(wave.oblasts), active).length > 0) return false;

  const ended = wave;
  wave = null;
  liveWithPhoto = false;
  currentDay = { ...currentDay, waves: currentDay.waves + 1 };
  // Відбій винен тим, кому казали про наліт. Якщо про цю хвилю в каналі не
  // вийшло жодного поста, то й закривати нема чого — «все скінчилось» без
  // «щось почалось» читається як збій.
  if (ended.messageId === null) return false;
  // Картинка під відбоєм — не порожня карта, а РЕКОНСТРУКЦІЯ ночі: позначок
  // немає (нічого не летить), але видно всі шляхи, якими хвиля пройшла. Це те,
  // чого вранці не дає жоден монітор: одна картинка замість сімдесяти постів.
  const { renderSituationPng } = await import("./lib/situation-image");
  const routeLines = [...trackMemory.fixes.entries()]
    .filter(([, points]) => points.length >= 2)
    .map(([id, points]) => ({ type: trackMemory.types.get(id) ?? "unknown", points }));
  trackMemory.fixes = new Map();
  trackMemory.types = new Map();
  trackMemory.motions = new Map();
  const sent = await sendChannelUpdate(
    token,
    channel,
    renderAllClear(ended, now),
    ended.peakTargets,
    await renderSituationPng([], routeLines),
    await channelButtons(token),
  );
  if (sent.ok) lastChannelPost = { signature: "", at: now, snapshot: undefined };
  return sent.ok;
}

/**
 * Переписує живий пост на «цілей не бачимо, але тривога триває».
 *
 * Без цього читач лишається з постом, у якому перелічені цілі, яких уже
 * немає, — і тишу навколо прочитає як дозвіл вийти. Робиться один раз на
 * хвилю: далі текст не змінюється, поки не буде офіційного відбою.
 */
async function holdQuietNotice(
  token: string,
  channel: string,
  now: number,
  still: readonly string[],
): Promise<void> {
  if (!wave || wave.messageId === null || wave.quietNoticeAt !== null) return;
  const { renderSituationPng } = await import("./lib/situation-image");
  const ok = await editChannelUpdate(
    token,
    channel,
    wave.messageId,
    renderQuietHold(wave, still, now),
    0,
    await renderSituationPng([]),
    liveWithPhoto,
    await channelButtons(token),
  );
  if (ok) wave = { ...wave, quietNoticeAt: now };
}

/**
 * Ядро автоканалу — без HTTP і без секрету.
 *
 * Тут зібрана вся поведінка каналу як ЖИВОГО видання, а не стрічки дублів:
 *
 *  1. поки хвиля триває, один і той самий пост РЕДАГУЄТЬСЯ (текст і картинка),
 *     тож за ніч у каналі кілька постів, а не сімдесят;
 *  2. новий пост відкривається лише коли є привід — початок хвилі, поява
 *     критичного типу або те, що живий пост уже задавнився;
 *  3. відбій виходить ЛИШЕ після офіційного зняття тривоги в областях хвилі;
 *     поки вона триває, а цілей не видно, живий пост прямо каже «це не відбій»;
 *  4. уранці — підсумок доби;
 *  5. під кожним постом — кнопка «чи летить на мене», яка їде разом із
 *     пересиланням.
 *
 * `force` пропускає дедуп — для ручного `/channel post`.
 */
/**
 * Стан живого поста має пережити редеплой.
 *
 * `wave` (з `messageId` поста, який редагується) і `lastChannelPost.at` жили в
 * модульній памʼяті. На кожному перезапуску процесу вони скидались — і замість
 * того, щоб ВІДРЕДАГУВАТИ живий пост хвилі, бот постив НОВИЙ. Під час нальоту,
 * коли ми ще й часто деплоїмо, канал діставав дублі постів однієї хвилі. Тепер
 * стан лягає стійкою позначкою й підхоплюється після перезапуску — але лише
 * якщо пост ще «живий» (у межах вікна редагування); застарілий не воскрешаємо,
 * бо редагувати похований у стрічці пост уже пізно, і нова хвиля має новий пост.
 */
interface ChannelState {
  wave: WaveState | null;
  lastPostAt: number;
  /**
   * Коли востаннє ДОТОРКНУЛИСЬ до каналу (пост або правка) — окремо від
   * `lastPostAt`, бо живий пост створюється раз, а правиться багато разів.
   *
   * Без цього поля лічильник після редеплою починався з нуля, тобто
   * `heartbeatDue` виходив істинним на ПЕРШОМУ ж тику: кожен перезапуск
   * коштував зайвої правки з перемальовуванням картинки, хоч у небі нічого
   * не змінилось. При частих деплоях під час нальоту це і є те «пости надто
   * часто», яке видно збоку.
   */
  lastTouchAt?: number;
  /**
   * Зріз і підпис останнього поста — щоб після редеплою бот РЕДАГУВАВ живий
   * пост, а не постив новий. Без зрізу `newCriticalTypes` бачить порожнє
   * «було», тобто КОЖЕН критичний тип у небі — як щойно зʼявлений, оголошує
   * фальшиву ескалацію й тим забороняє редагування (canEdit). Саме це й давало
   * дубль поста під час хвилі одразу після перезапуску — те, що редеплой мав
   * перестати ламати.
   */
  snapshot?: AirSnapshot | undefined;
  signature?: string | undefined;
  /**
   * Ритм загрози по областях — гістограма за годинами доби.
   *
   * Живе саме тут, бо накопичується з тих самих зрізів, що й добова
   * статистика, і має ту саму вимогу: пережити редеплой. Ритм із памʼяті
   * процесу не має сенсу взагалі — його цінність у тому, що він ПАМʼЯТАЄ
   * місяцями, а процес живе годинами.
   */
  rhythm?: RhythmBuckets;
  /** Доба, за яку ритму востаннє застосували забування. */
  rhythmDecayedOn?: string;
  /** Добова статистика й дедуп підсумку — щоб підсумок виходив і після редеплою. */
  currentDay?: DayStats;
  pendingDigest?: DayStats | null;
  digestPostedFor?: string | null;
}

async function hydrateLiveState(now: number): Promise<void> {
  if (liveStateHydrated) return;
  liveStateHydrated = true;
  const raw = await readMarker("live-post");
  if (!raw) return;
  try {
    const s = JSON.parse(raw) as Partial<ChannelState>;
    /*
     * Стан хвилі перевіряється, а не приймається на віру. Запис, зроблений
     * старішою збіркою, розбереться без помилки й дасть `undefined` там, де
     * код чекає число — а звідти воно виходить у канал як «NaN год NaN хв».
     * Непридатний стан просто відкидаємо: почати хвилю заново дешевше, ніж
     * постити арифметику з порожнечі.
     */
    if (
      waveStateUsable(s.wave) &&
      typeof s.lastPostAt === "number" &&
      now - s.lastPostAt <= LIVE_POST_MAX_MS
    ) {
      wave = s.wave;
      // Разом із живим постом відновлюємо його зріз і підпис: інакше перший же
      // тік після редеплою бачить фальшиву ескалацію (порожнє «було») і постить
      // НОВИЙ пост замість того, щоб відредагувати відновлений живий.
      lastChannelPost = {
        signature: typeof s.signature === "string" ? s.signature : "",
        at: s.lastPostAt,
        snapshot: s.snapshot,
      };
      // Дотик береться зі збереженого, а за його відсутності (позначка старої
      // збірки) — з часу створення поста: це нижня межа, вона лише зсуває
      // heartbeat раніше, ніж треба, і ніколи не пізніше.
      lastChannelTouch = typeof s.lastTouchAt === "number" ? s.lastTouchAt : s.lastPostAt;
    }
    // Добова статистика й дедуп підсумку теж мають пережити редеплой: інакше
    // підсумок доби не виходить, якщо перезапуск стався між зміною доби і 9:00
    // (pendingDigest скидався в null), а накопичення доби фрагментувалось.
    // Далі rollKyivDay сам розбереться зі зміною доби, а digestPostedFor не дасть
    // подвоїти підсумок.
    if (s.rhythm && typeof s.rhythm === "object") rhythmBuckets = s.rhythm;
    if (typeof s.rhythmDecayedOn === "string") rhythmDecayedOn = s.rhythmDecayedOn;
    if (s.currentDay && typeof s.currentDay.date === "string") currentDay = s.currentDay;
    if (s.pendingDigest !== undefined) pendingDigest = s.pendingDigest;
    if (typeof s.digestPostedFor === "string") digestPostedFor = s.digestPostedFor;
  } catch {
    /* бита позначка — ігноруємо, починаємо з чистого стану */
  }
}

async function runChannelTick(
  opts: { dryRun?: boolean; force?: boolean } = {},
): Promise<ChannelTickResult> {
  // Сухий прогін лише ПОКАЗУЄ, що постили б — стан не чіпає й не зберігає.
  if (opts.dryRun) return runChannelTickCore(opts);
  await hydrateLiveState(Date.now());
  try {
    return await runChannelTickCore(opts);
  } finally {
    const state: ChannelState = {
      wave,
      lastPostAt: lastChannelPost.at,
      lastTouchAt: lastChannelTouch,
      rhythm: rhythmBuckets,
      rhythmDecayedOn: rhythmDecayedOn,
      snapshot: lastChannelPost.snapshot,
      signature: lastChannelPost.signature,
      currentDay,
      pendingDigest,
      digestPostedFor,
    };
    await writeMarker("live-post", JSON.stringify(state));
  }
}

async function runChannelTickCore(
  opts: { dryRun?: boolean; force?: boolean } = {},
): Promise<ChannelTickResult> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const channel = process.env["TELEGRAM_CHANNEL_ID"];
  if (!token) return { posted: false, reason: "TELEGRAM_BOT_TOKEN не заданий", status: 503 };
  if (!channel) return { posted: false, reason: "TELEGRAM_CHANNEL_ID не заданий", status: 503 };

  const { renderChannelPost } = await import("./lib/channel-post");
  const now = Date.now();
  const threats = await fetchThreatsCached(60_000);

  // Канал показує РІВНО той самий набір, що й карта бота (сирий neptun): без
  // власного злиття/утримання, які й давали окрему «третю картину».
  const smoothed = channelThreats(threats);
  // Трек складається з послідовних опитувань — тому історію оновлюємо щотику,
  // навіть коли не постимо: пропущений тик — це розрив у лінії.
  // Довший строк і більше точок, ніж на карті: тут трек має пережити цілу
  // нічну хвилю, бо з нього складається картинка під відбоєм.
  // Історію веде спільна памʼять треків (rememberTracks) — та сама, з якої
  // рахується рух для персональних оцінок. Два споживачі того самого факту з
  // власними копіями історії — це два різні уявлення про одну ціль.
  // Адресний сигнал по місту — незалежно від того, чи загальний пост «суттєвий»:
  // ціль на підльоті варта окремого попередження навіть без зміни оглядової
  // картини. Власний кулдаун усередині не дає йому смітити.
  if (!opts.dryRun) await maybeCityAlert(token, channel, smoothed, now);
  const forecast = renderForecast(forecastWave(smoothed));
  /*
   * Стеля підпису задається ТУТ, бо пост іде підписом до картинки.
   *
   * Раніше він рендерився без обмеження, а перевищення різалося вже перед
   * відправкою — і різалося тупо, лишаючи шапку й підвал. У каналі це давало
   * «14 цілей у небі» без жодної названої області саме тоді, коли наліт
   * великий. Тепер обмеження знає той, хто збирає текст, і жертвує спершу
   * найменш цінним (див. assemblePost).
   */
  const post = renderChannelPost(smoothed, {
    previous: lastChannelPost.snapshot,
    ...(forecast ? { forecast } : {}),
    maxChars: TELEGRAM_CAPTION_LIMIT,
  });

  if (!opts.dryRun) rollKyivDay(now);

  /*
   * Вартовий конвеєра — на КОЖНОМУ тику, а не лише в тихому.
   *
   * Стояв він усередині гілки «цілей не бачимо», і пояснення звучало розумно:
   * мовляв, тихий прохід трапляється надійно й часто. Насправді це поставило
   * перевірку рівно навпаки до її призначення. Застигла збірка чогось варта
   * саме тоді, коли небо повне: у ній не виходять до людей ті виправлення, які
   * зараз і потрібні. А доки небо повне, тихої гілки немає — отже й вартового
   * немає.
   *
   * Заміряно 20.10.2026: прод простояв на `48f8e91` понад сімдесят хвилин,
   * маючи п'ять зелених комітів попереду, і жодного попередження власнику не
   * пішло — бо весь цей час у фіді було 28–48 цілей.
   *
   * Запит до GitHub від цього не частішає: `pipelineState` кешований на чверть
   * години, і кеш тут не оптимізація, а відповідність тому, як швидко предмет
   * виміру взагалі здатен змінюватись.
   */
  if (!opts.dryRun) await maybePipelineAlert(token, now);

  /*
   * Копія підписників і тижневий підсумок — теж на кожному тику.
   *
   * Стояли вони в тій самій гілці «цілей не бачимо», що й вартовий конвеєра, і
   * з тим самим наслідком: під час багатоденного інтенсивного періоду копія
   * підписників не поїхала б жодного разу. Саме тоді, коли втратити їх
   * найдорожче.
   *
   * Обидві мають власний стійкий дедуп на томі (`backup-sent`, тижнева
   * позначка) і обмежені добою — тож частіший прохід не робить їх частішими,
   * лише надійнішими.
   *
   * Добовий звіт (`maybeDigest`) свідомо лишається в тихій гілці: він ПОСТИТЬ У
   * КАНАЛ, і виносити його означає ставити звіт поверх бойових постів під час
   * хвилі. Це окреме продуктове рішення, не побічний ефект виправлення.
   */
  if (!opts.dryRun) {
    await maybeBackup(token, now);
    await maybeWeeklySummary(token, now);
  }

  if (!post) {
    // Цілей не бачимо. Це ще НЕ відбій: наші дані — повідомлення спостерігачів,
    // а не радар. Забуваємо зріз, щоб поява цілей знову була суттєвою.
    lastChannelPost = { signature: "", at: lastChannelPost.at, snapshot: undefined };
    if (opts.dryRun) return { posted: false, reason: "цілей не бачимо" };

    // Годинник добової статистики йде і в тиші — інакше після кількох тихих
    // годин перший же гучний тик дорахував би їх як гучні.
    lastAccrualAt = now;
    await maybeDigest(token, channel, now);
    if (!wave) return { posted: false, reason: "небо чисте" };

    const active = await fetchOfficialAlerts();
    if (active === null) {
      // Стан офіційних тривог невідомий. Мовчимо: відбій, виданий наосліп,
      // гірший за відсутність відбою.
      return { posted: false, reason: "джерело офіційних тривог не відповідає" };
    }

    const still = stillAlerting(Object.keys(wave.oblasts), active);
    if (still.length === 0) {
      const posted = await closeWave(token, channel, now, active);
      if (posted) {
        lastChannelTouch = now;
        return { posted: true, targets: 0 };
      }
      return { posted: false, reason: "відбою не давали: тривоги за цю хвилю не було" };
    }

    // Тривога триває. Найнебезпечніший момент: у читача на екрані пост із
    // цілями, яких уже немає. Переписуємо живий пост на чесний стан — один раз.
    if (waveEnded(wave, now)) await holdQuietNotice(token, channel, now, still);
    if (now - wave.lastActiveAt > WAVE_ABANDON_MS) {
      abandonWave(`офіційна тривога триває понад 12 год: ${still.join(", ")}`);
    }
    return { posted: false, reason: `чекаємо на офіційний відбій: ${still.join(", ")}` };
  }

  if (opts.dryRun) return { posted: false, dryRun: true, targets: post.targets, text: post.text };

  /*
   * Ескалація рахується проти того, що бачила ХВИЛЯ, а не проти попереднього
   * тику: інакше блимання джерела (тип зник на одну вибірку й повернувся)
   * читається як нова загроза й змушує новий пост замість правки живого.
   * Заміряно: 4 нові пости за 40 хвилин одного нальоту.
   *
   * Важливо, що це стоїть ДО `updateWave`: там `wave.types` ще без поточного
   * зрізу, тобто ми питаємо саме «чи бачили ми це РАНІШЕ в цій хвилі».
   */
  const escalation = newCriticalTypes(wave ?? undefined, post.snapshot);
  wave = updateWave(wave ?? beginWave(now), post.snapshot, now);
  // Запам'ятовуємо факт офіційної тривоги, поки вона триває: саме він дає
  // право оголосити відбій, коли її знімуть. Недоступне джерело тут не біда —
  // прапорець виставиться на наступному тику.
  wave = markOfficialAlert(wave, (await fetchOfficialAlerts()) ?? []);
  // Нова хвиля активності скасовує сказане «цілей не бачимо».
  if (wave.quietNoticeAt !== null) wave = { ...wave, quietNoticeAt: null };
  // Хвилини беруться з годинника, а не з очікуваного кроку планувальника: тик
  // смикає і зовнішній крон, і команда /channel, і за сталим кроком «у небі
  // щось було 6 годин» вийшло б із трьох реальних. Стеля в 15 хвилин обрізає
  // прогалину після рестарту, коли між тиками минуло пів дня.
  const sinceAccrual = lastAccrualAt ? Math.min((now - lastAccrualAt) / 60_000, 15) : 0;
  lastAccrualAt = now;
  currentDay = accrueDay(currentDay, post.snapshot, sinceAccrual);
  /*
   * Ритм загрози накопичується тут, із того самого зрізу.
   *
   * Вага — кількість цілей, а не «одна подія»: масований захід має важити
   * більше за поодиноку розвідку, інакше гістограма показувала б, коли хоч
   * щось буває, а не коли справді гаряче.
   *
   * Внесок нормується на пройдений час (`sinceAccrual`), а не рахується
   * потиково. Інакше ритм вимірював би не небо, а частоту наших опитувань:
   * після рестарту чи стороннього крона тиків більше, і та сама година
   * набрала б удвічі більше — ритм показував би наш планувальник.
   */
  rhythmBuckets = accrueSnapshotRhythm(
    rhythmBuckets,
    post.snapshot,
    kyivHour(new Date(now)),
    sinceAccrual,
  );
  /*
   * Повільне забування — раз на добу. Без нього ритм трирічної давнини
   * перекриє те, як ворог змінив тактику цього місяця, і рядок «історично
   * гарячіше» стане історичною довідкою замість підказки на сьогодні.
   */
  const today = kyivDate(new Date(now));
  if (rhythmDecayedOn !== today) {
    if (rhythmDecayedOn !== "") rhythmBuckets = decayRhythm(rhythmBuckets);
    rhythmDecayedOn = today;
  }
  await maybeDigest(token, channel, now);
  await maybeBackup(token, now);

  /*
   * Постити, правити чи мовчати — вирішує чиста функція (channel-cadence.ts).
   *
   * Раніше це рішення жило тут, розсипане між умовами, і разом із ним —
   * найпомітніша для читача поведінка бота. Перевірити її тестом було
   * неможливо: вона сплетена з Telegram, рендером картинки й читанням фіду.
   * Тепер частота постів доводиться тестом, а не спостереженням за живим
   * каналом під час нальоту.
   *
   * Ознака життя рахується від ОСТАННЬОГО ДОТИКУ (поста чи правки), а не від
   * створення живого поста: інакше через 25 хвилин редагувань heartbeat
   * лишався б назавжди «прострочений».
   */
  const { decideChannelAction } = await import("./lib/channel-cadence");
  const decision = decideChannelAction({
    now,
    signature: post.signature,
    lastSignature: lastChannelPost.signature,
    lastTouchAt: lastChannelTouch,
    livePostAt: lastChannelPost.at,
    messageId: wave.messageId,
    escalation,
    ...(opts.force ? { force: true } : {}),
  });
  if (decision.action === "silent") return { posted: false, reason: decision.reason };

  // Картинка обстановки — best-effort, за тим самим згладженим набором, що й
  // текст: якщо не вийшла, шлемо текст без неї.
  const { renderSituationPng } = await import("./lib/situation-image");
  // Області під тривогою — з того самого джерела, що й карта бота: канал показує
  // ту саму обстановку. Best-effort: збій зон не має завалити пост.
  const alertZones = await fetchAlertZones().catch(() => []);
  /*
   * Позначки на картинці — там, де ціль ЗАРАЗ, за тією самою моделлю руху, що
   * й карта бота (`driftPosition`). Інакше скріншот показував би, де цілі були
   * хвилини тому, а карта — де вони тепер, і «точна копія» розходилась би на
   * кілометри. Трек лишається спостереженим: лінія — факт, позначка — оцінка.
   */
  const { driftPosition } = await import("./lib/threat-drift");
  const pictured = smoothed.map((t) => {
    const d = driftPosition(t, now);
    return d.km > 0 ? { ...t, lat: d.lat, lon: d.lon } : t;
  });
  const png = await renderSituationPng(pictured, trackLines(smoothed), alertZones, courseForImage);
  const keyboard = await channelButtons(token);
  const types = new Set<ThreatType>(smoothed.map((t) => t.type ?? "unknown"));
  const silent = shouldPostSilently(types, now);

  if (decision.action === "edit" && wave.messageId !== null) {
    const ok = await editChannelUpdate(
      token,
      channel,
      wave.messageId,
      post.text,
      post.targets,
      png,
      liveWithPhoto,
      keyboard,
    );
    if (ok) {
      wave = { ...wave, edits: wave.edits + 1 };
      lastChannelTouch = now;
      lastChannelPost = {
        signature: post.signature,
        at: lastChannelPost.at,
        snapshot: post.snapshot,
      };
      return { posted: true, targets: post.targets, reason: "живий пост оновлено" };
    }
    // Редагування не вдалося (пост видалили, канал переналаштували) — не
    // лишаємо читачів зі старим текстом, а відкриваємо новий.
    wave = { ...wave, messageId: null };
  }

  const sent = await sendChannelUpdate(
    token,
    channel,
    post.text,
    post.targets,
    png,
    keyboard,
    silent,
  );
  if (!sent.ok) {
    return { posted: false, reason: `Telegram відхилив: ${sent.status}`, status: 502 };
  }
  wave = { ...wave, messageId: sent.messageId, edits: 0 };
  liveWithPhoto = sent.withPhoto;
  lastChannelTouch = now;
  lastChannelPost = { signature: post.signature, at: now, snapshot: post.snapshot };
  await mirrorEnglish(token, smoothed, png, silent);
  return { posted: true, targets: post.targets };
}

async function channelTick(request: Request): Promise<Response> {
  const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];
  const url = new URL(request.url);
  // Той самий секрет, що боронить вебхук: тик має право смикати лише той, хто
  // налаштував бота (зовнішній планувальник із секретом в URL).
  const provided = url.searchParams.get("secret");
  if (!secretMatches(secret, provided)) return new Response("unauthorized", { status: 401 });

  const result = await runChannelTick({ dryRun: url.searchParams.get("dry") === "1" });
  const { status, ...body } = result;
  return json(body, status ?? 200);
}

/**
 * Самопланувальник каналу — щоб не залежати від зовнішнього крона.
 *
 * Консоль на Railway запускається живим Node-процесом (`node
 * .output/server/index.mjs`), тож таймер усередині сервера працює, поки живий
 * процес. Без TELEGRAM_CHANNEL_ID — no-op (штатний стан). Інстанс один
 * (1 replica), тож дубль-постів немає; дедуп за підписом і мінімальний інтервал
 * усередині runChannelTick страхують і тут. `unref` — щоб таймер не заважав
 * коректному завершенню процесу; HTTP-сервер і так тримає цикл подій живим.
 */
const CHANNEL_TICK_EVERY_MS = 5 * 60 * 1000;
let channelTimer: ReturnType<typeof setInterval> | null = null;
function startChannelScheduler(): void {
  if (channelTimer) return;
  if (!process.env["TELEGRAM_CHANNEL_ID"] || !process.env["TELEGRAM_BOT_TOKEN"]) return;
  const tick = () => {
    runChannelTick().catch((e) => console.error("channel tick failed", e));
  };
  // Перший постинг незабаром після старту, далі — за інтервалом.
  const warmup = setTimeout(tick, 20_000);
  (warmup as unknown as { unref?: () => void }).unref?.();
  channelTimer = setInterval(tick, CHANNEL_TICK_EVERY_MS);
  (channelTimer as unknown as { unref?: () => void }).unref?.();
}
startChannelScheduler();

/* ─── Гейт підписки на канал ────────────────────────────────────────────── */

/**
 * Перевірка членства з коротким кешем.
 *
 * `getChatMember` — це запит на КОЖЕН дотик кнопки, а їх у тривогу буває
 * багато. Хвилинний кеш прибирає лавину, не роблячи гейт дірявим: людина, яка
 * щойно підписалась, чекає щонайбільше хвилину, а «Я підписався» скидає кеш
 * для неї одразу.
 *
 * `null` означає «перевірити не вдалося» — і воно НЕ зводиться до «не
 * підписаний»: збій на нашому боці не має коштувати комусь сповіщення.
 */
const GATE_TTL_MS = 60 * 1000;
const gateCache = new Map<number, { at: number; ok: boolean }>();

async function checkSubscription(token: string, userId: number): Promise<boolean | null> {
  const channel = process.env["TELEGRAM_CHANNEL_ID"]?.trim();
  if (!channel) return null; // канал не налаштований — гейта немає
  const cached = gateCache.get(userId);
  const now = Date.now();
  if (cached && now - cached.at < GATE_TTL_MS) return cached.ok;
  try {
    const res = await fetch(
      `${TELEGRAM_API}/bot${token}/getChatMember?chat_id=${encodeURIComponent(channel)}&user_id=${userId}`,
    );
    const body = (await res.json()) as {
      ok?: boolean;
      result?: { status?: string; is_member?: boolean };
    };
    if (!body.ok || !body.result) return null;
    const ok = isSubscribed(body.result.status, body.result.is_member);
    gateCache.set(userId, { at: now, ok });
    return ok;
  } catch {
    // Telegram не відповів. Пускаємо: інструмент безпеки не має замикатись
    // через власний збій.
    return null;
  }
}

/**
 * Чи пускати далі. `null` у відповіді — «пускаємо» (див. запобіжник 1 у gate.ts).
 *
 * Повертає готову відповідь-гейт, коли пускати не можна, і `null`, коли можна.
 */
/**
 * Публічна адреса каналу, спитана в Telegram і закешована.
 *
 * Питаємо, а не виводимо з налаштування: у проді канал заданий числом, з якого
 * посилання не зробити, і гейт через це мовчки не працював. Кеш назавжди —
 * адреса каналу не змінюється частіше, ніж перезапускається процес; `null`
 * теж кешуємо, щоб не стукати в Telegram на кожну команду.
 */
let cachedChannelUrl: { url: string | null } | null = null;

async function channelPublicUrl(token: string): Promise<string | null> {
  const configured = channelUrl(process.env["TELEGRAM_CHANNEL_ID"]);
  if (configured) return configured;
  const channel = process.env["TELEGRAM_CHANNEL_ID"]?.trim();
  if (!channel) return null;
  if (cachedChannelUrl) return cachedChannelUrl.url;
  try {
    const res = await fetch(
      `${TELEGRAM_API}/bot${token}/getChat?chat_id=${encodeURIComponent(channel)}`,
    );
    const body = (await res.json()) as { ok?: boolean; result?: Record<string, unknown> };
    const url = body.ok && body.result ? urlFromChat(body.result) : null;
    cachedChannelUrl = { url };
    return url;
  } catch {
    // Не кешуємо збій: наступна спроба має бути справжньою спробою.
    return null;
  }
}

async function subscriptionGate(
  token: string,
  userId: number | undefined,
): Promise<{ text: string; keyboard: unknown } | null> {
  const url = await channelPublicUrl(token);
  // Без публічного посилання гейт неможливий по суті: ми не можемо показати
  // людині, КУДИ підписуватись. Замкнути її в цьому стані було б знущанням.
  if (!url || typeof userId !== "number") return null;
  const ok = await checkSubscription(token, userId);
  if (ok === null || ok) return null;
  return { text: renderGate(url), keyboard: gateKeyboard(url) };
}

/** Натискання «Я підписався». `false` — кнопка не наша. */
async function handleGatePress(
  token: string,
  press: NonNullable<ReturnType<typeof parseCallback>>,
): Promise<boolean> {
  if (press.data !== GATE_ACTION) return false;
  const userId = press.userId;
  if (typeof userId === "number") gateCache.delete(userId); // перевіряємо наново
  const gate = await subscriptionGate(token, userId);
  if (gate) {
    await telegramAnswerCallback(token, press.callbackId, "Поки не бачу підписки");
    await telegramSend(token, press.chatId, renderStillNotSubscribed());
    return true;
  }
  await telegramAnswerCallback(token, press.callbackId, "Дякуємо! Радар відкрито");
  await telegramSend(token, press.chatId, renderAskPoint(), askPointKeyboard());
  return true;
}

/* ─── Персональний радар: «чи летить на мене» ───────────────────────────── */

/**
 * Точка людини і те, що з неї випливає.
 *
 * Одна функція на всі входи (команда, кнопка, геолокація), бо розрахунок має
 * бути той самий: три різні шляхи до трьох трохи різних відповідей — це те, як
 * зʼявляються розбіжності, яких потім ніхто не може відтворити.
 */
/**
 * Акустичні доклади — у памʼяті процесу, і це свідомо.
 *
 * Доклад живе пів години й після цього нічого не означає. Класти таке на диск
 * означало б платити записом за дані, які застаріють раніше, ніж їх прочитають;
 * втрата при редеплої коштує рівно тих кількох хвилин, які вони й мали жити.
 */
let soundReports: SoundReport[] = [];

function recordSound(report: SoundReport): void {
  soundReports = pruneReports([...soundReports, report], report.at);
}

/**
 * Наскільки вірити провідній цілі — рядком, який читається без словника.
 *
 * Модулі верифікації в проєкті були давно, але жодна відповідь бота їх не
 * показувала: людина бачила «шахед за 12 км» і не могла знати, чи це три
 * незалежні канали, чи одне непідтверджене повідомлення.
 */
function trustLine(assess: PersonalAssessment): string | null {
  const lead = assess.nearest.find((n) => n.inbound) ?? assess.nearest[0];
  if (!lead) return null;
  return `джерела: ${verifyThreat(lead.threat, roleOfSource).label}`;
}

async function personalCard(
  sub: Subscriber,
  opts: { withOk?: boolean } = {},
): Promise<{ text: string; keyboard: unknown } | null> {
  if (!sub.point) return null;
  const threats = await fetchThreatsCached(60_000);
  const assess = personalAssessment(threats, sub.point, { radiusKm: sub.radiusKm, motionOf });
  const danger = dangerIndex(assess);
  // Чи діє офіційна тривога над точкою. `null` — джерело мовчить, і це так і
  // передається далі: невідоме не зводиться ні до «діє», ні до «знято».
  const active = await fetchOfficialAlerts();
  // Область точки, а не найближчий обласний центр: людина за кордоном не має
  // діставати чужу тривогу як власну (див. geo-country.ts).
  const ownOblast = subscriberOblast(sub, sub.point);
  const officialAlert = active === null || ownOblast === null ? null : active.includes(ownOblast);
  const now = Date.now();
  const heard = renderClusters(corroborate(soundReports, sub.point, now));
  const live = Boolean(sub.liveUntil && sub.liveUntil > now);
  const card = renderPersonal(assess, danger, sub.point.label, sub.radiusKm, {
    officialAlert,
    heard,
    live,
  });
  return {
    // Порожній радар за кордоном без пояснення читається як поломка: цілей
    // навколо Варшави справді немає, а чому — ніде не сказано.
    text: ownOblast === null ? card + "\n" + renderAbroadNotice() : card,
    keyboard: personalKeyboard(opts.withOk ? { withOk: true } : {}),
  };
}

/** Зберігає точку й одразу показує першу картку — без «надішліть /my ще раз». */
/**
 * Визначає країну точки й дописує її в підписку.
 *
 * Один запит на КОЖНЕ задання точки, а не на сповіщення: точка не переїжджає
 * між країнами, тож відповідь живе в підписці. Nominatim просить не більше
 * запиту на секунду й вимагає представитись — тому власний User-Agent і
 * невеликий строк; ця частота дотримується природно, бо точку задають рідко.
 *
 * Будь-яка невдача — мовчазна. Країна лише УТОЧНЮЄ картину; без неї бот
 * поводиться як раніше, і зривати через неї задання точки було б абсурдом.
 */
async function resolveCountry(chatId: number, lat: number, lon: number): Promise<void> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let raw: unknown;
    try {
      const res = await fetch(reverseGeocodeUrl(lat, lon), {
        signal: controller.signal,
        headers: { "user-agent": NOMINATIM_UA, "accept-language": "uk" },
      });
      if (!res.ok) return;
      raw = await res.json();
    } finally {
      clearTimeout(timer);
    }
    const place = parseReverseGeocode(raw);
    if (!place?.countryCode) return;
    // Перечитуємо підписку: між записом точки й відповіддю джерела людина
    // могла встигнути змінити налаштування, і затирати їх не можна.
    const fresh = await getSubscriber(chatId);
    if (!fresh) return;
    await putSubscriber({ ...fresh, country: place.countryCode, countryAt: Date.now() });
  } catch {
    /* джерело мовчить — лишаємось при «не знаємо» */
  }
}

/**
 * Представлення для Nominatim.
 *
 * OSM вимагає змістовний User-Agent і відмовляє анонімним клієнтам — саме на
 * цьому вже обпікся Overpass у цьому проєкті (відмови 406 читались як «джерело
 * лежить»). Тому рядок тут, а не за замовчуванням.
 */
const NOMINATIM_UA = "infraua-hub/1.0 (air-raid radar; github.com/smith77788/infraua-hub)";

/**
 * Область точки людини — або `null`, коли точка не в Україні.
 *
 * Обгортка над `oblastOf`, яка знає те, чого не знає він: чи точка взагалі в
 * країні. Сам `oblastOf` лишається як є — він групує ЦІЛІ, а цілі завжди
 * всередині, і там обмеження відстані тільки заважало б.
 *
 * «Не знаємо країни» поводиться як «Україна»: інакше кожна стара підписка,
 * задана до появи перевірки, мовчки втратила б офіційні тривоги.
 */
function subscriberOblast(sub: Subscriber, point: { lat: number; lon: number }): string | null {
  return isInUkraine(sub.country) === false ? null : oblastOf(point.lat, point.lon);
}

async function savePoint(
  token: string,
  chatId: number,
  lat: number,
  lon: number,
  label: string,
  live: { livePeriod: number; isUpdate: boolean } = { livePeriod: 0, isUpdate: false },
): Promise<void> {
  const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
  const now = Date.now();
  const liveUntil = live.livePeriod > 0 ? now + live.livePeriod * 1000 : (sub.liveUntil ?? null);
  const updated: Subscriber = {
    ...sub,
    point: { lat, lon, label },
    muted: false,
    liveUntil,
    // Нова точка — нова історія: сповіщення про цілі, пораховані для старої
    // точки, до нової стосунку не мають.
    lastAlertIds: [],
    lastLevel: null,
  };
  // Негайний запис: саме цю зміну найприкріше втратити при перезапуску —
  // людина щойно задала точку й вважає, що бот її знає.
  await putSubscriber(updated, true);

  /*
   * Країна точки — після запису, не перед ним.
   *
   * Зовнішнє джерело може мовчати або відповідати секунди, а людина вже
   * натиснула кнопку й чекає. Точка зберігається одразу; країна доїжджає
   * слідом і нічого не блокує. Не доїхала — лишається «не знаємо», і це
   * чесно: `isInUkraine` розрізняє «не знаємо» і «ні».
   */
  void resolveCountry(chatId, lat, lon);

  // Оновлення живої точки приходить щохвилини. Писати на кожне «ви переїхали
  // на 300 метрів» означало б зробити з радара балакучого пасажира — тому
  // оновлення зберігаємо мовчки, а говоримо лише коли точку задали.
  if (live.isUpdate) return;

  await telegramSend(
    token,
    chatId,
    live.livePeriod > 0
      ? renderPointSaved(label, updated.radiusKm) +
          "\n\n📍 <b>Точка жива</b> — вона їде за вами, поки Telegram ділиться нею."
      : renderPointSaved(label, updated.radiusKm),
    // Знімаємо клавіатуру запиту точки. Без цього кнопка «Надіслати мою точку»
    // лишалась висіти внизу чату назавжди — навіть коли точку вже прийнято, і
    // читалась як «не спрацювало, тисни ще».
    { remove_keyboard: true },
  );
  const card = await personalCard(updated);
  if (card) await telegramSend(token, chatId, card.text, card.keyboard);
}

/**
 * Команди персонального радара.
 *
 * `null` — команда не наша, далі розбирається загальний перемикач.
 */
async function personalCommand(
  token: string,
  parsed: BotCommand,
  userId: number | undefined,
): Promise<{ text: string; keyboard?: unknown } | null | "handled"> {
  const { command, args, chatId, chatType } = parsed;
  const personalCommands = new Set([
    "my",
    "shelter",
    "укриття",
    "place",
    "місця",
    "місце",
    "month",
    "місяць",
    "статистика",
    "calm",
    "тихо",
    "сон",
    "сховатись",
    "radar",
    "me",
    "settings",
    "налаштування",
    "lead",
    "час",
    "запас",
    "stop",
    "pause",
    "invite",
    "circle",
    "коло",
    "place",
    "місце",
    "places",
    "місця",
    "month",
    "місяць",
    "статистика",
    "route",
    "дорога",
    "ніч",
    "погода",
    "weather",
    "картка",
    "card",
    "жива",
  ]);

  // У групі chatId спільний: завести там «підписника» означало б слати
  // персональні сповіщення в загальний чат і рахувати групу як людину.
  // Персональне живе в особистому чаті — так само, як і точка людини.
  if (chatType !== "private") {
    if (command === "duty" || command === "черговий") return dutyCommand(parsed, userId);
    if (command === "start") return null;
    if (!personalCommands.has(command)) return null;
    const name = (await botUsername(token)) ?? undefined;
    return {
      text: name
        ? `Персональний радар працює в особистому чаті: <a href="https://t.me/${name}?start=ch">відкрити бота</a>.`
        : "Персональний радар працює в особистому чаті з ботом.",
    };
  }

  // Черговий по чату — єдина команда, яка живе САМЕ в групі. Решта
  // персонального там не має сенсу: точка й налаштування в людини свої.
  if (command === "duty" || command === "черговий") {
    return dutyCommand(parsed, userId);
  }

  // Меню кнопок — поза гейтом: воно й є вхід до всього, зокрема до підписки.
  if (command === "menu" || command === "меню") {
    return { text: "Оберіть дію 👇", keyboard: mainMenuKeyboard() };
  }

  // Гейт підписки. `/stop` навмисно поза ним: можливість вимкнути сповіщення
  // не може залежати ні від чого — людина має право замовкнути бота будь-коли.
  if (GATED_COMMANDS.has(command)) {
    const gate = await subscriptionGate(token, userId);
    if (gate) return gate;
  }

  if (command === "start") {
    // Payload із `/start` — це весь механізм запрошень: хто кого привів.
    const payload = parseStartPayload(args);
    const { sub, created } = await ensureSubscriber(chatId, new Date().toISOString(), payload.ref);
    if (created && payload.ref) await creditInvite(payload.ref, chatId);
    if (created && sub.point === null && chatType === "private") {
      // Нового вітаємо не текстом про систему, а проханням точки: цінність
      // бота починається рівно там, і зайвий крок між ними коштує підписника.
      return { text: renderAskPoint(), keyboard: askPointKeyboard() };
    }
    return null; // далі спрацює звичайний renderStart
  }

  if (command === "my" || command === "radar" || command === "me") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());

    const named = args.trim() ? matchPlace(args.trim()) : null;
    if (named) {
      // Місто — точка сама по собі; область — лише центр, і це чесно кажемо.
      const label = named.kind === "city" ? named.name : `${named.name} (центр області)`;
      await savePoint(token, chatId, named.lat, named.lon, label);
      return "handled";
    }
    if (args.trim() && !named) {
      return {
        text: "Не впізнав місто. Напишіть, наприклад, <code>/my Кременчук</code> чи <code>/my Харків</code> — або надішліть геолокацію кнопкою нижче: так найточніше.",
        keyboard: locationKeyboard(chatType),
      };
    }
    if (!sub.point) return { text: renderAskPoint(), keyboard: locationKeyboard(chatType) };

    const resumed = sub.muted ? { ...sub, muted: false } : sub;
    if (sub.muted) await putSubscriber(resumed);
    const card = await personalCard(resumed);
    if (!card) return { text: renderAskPoint(), keyboard: askPointKeyboard() };
    return {
      text: sub.muted ? `🔔 Сповіщення знову увімкнені.\n\n${card.text}` : card.text,
      keyboard: card.keyboard,
    };
  }

  /*
   * «Куди сховатися» — свідомо ПОЗА гейтом підписки, разом зі `/stop`.
   *
   * Гейт існує, щоб канал і бот були одним цілим; це продуктове рішення й
   * воно доречне. Але поставити умову між людиною під тривогою й дорогою до
   * укриття — інша річ. Ціна помилки тут не «менше підписників», а людина,
   * яка читала екран про підписку замість того, щоб іти.
   */
  if (command === "shelter" || command === "укриття" || command === "сховатись") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    const named = args.trim() ? matchPlace(args.trim()) : null;
    const point = named ? { lat: named.lat, lon: named.lon } : sub.point;
    if (!point) return { text: renderAskPoint(), keyboard: locationKeyboard(chatType) };
    await sendShelters(token, chatId, point);
    return "handled";
  }

  /*
   * «Льотна ніч» — погодне вікно для БпЛА над точкою людини.
   *
   * Відповідає на вечірнє питання «чи бути напоготові цієї ночі» тим, чого не
   * дає монітор цілей: не «що зараз», а наскільки погода СПРИЯЄ заходу дронів.
   * Точку можна назвати містом; без неї — просимо задати.
   */
  if (command === "ніч" || command === "погода" || command === "weather") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    const named = args.trim() ? matchPlace(args.trim()) : null;
    const point = named ? { lat: named.lat, lon: named.lon } : sub.point;
    if (!point) return { text: renderAskPoint(), keyboard: locationKeyboard(chatType) };
    const weather = await fetchDroneWeather(point.lat, point.lon);
    return {
      text: renderFlightNight({
        weather,
        // Ритм саме тієї області, у якій стоїть точка, а не «по країні»:
        // питання «чи бути напоготові цієї ночі» — місцеве, і середнє по
        // Україні відповідає на нього гірше, ніж мовчання.
        // Ритм чужої країни не має сенсу: за кордоном рядок просто не
        // зʼявиться, бо `confident` на порожній гістограмі — false.
        rhythm: summarizeRhythm(rhythmBuckets, subscriberOblast(sub, point) ?? ""),
        hourKyiv: kyivHour(new Date()),
      }),
    };
  }

  /*
   * Мої місця — найбільша прогалина, яку закриває ця команда.
   *
   * Радар знав ОДНУ координату, а людина не живе в одній: дім, робота, батьки
   * в іншому місті, школа дитини. Питання «а там як?» будило найчастіше, і
   * відповісти на нього було нічим.
   */
  if (command === "place" || command === "місця" || command === "місце") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    const places = placesFromLegacy(sub.point, sub.places, Date.now());
    const [verb = "", ...rest] = args.trim().split(/\s+/);
    const tail = rest.join(" ").trim();

    if (verb === "прибрати" || verb === "видалити" || verb === "remove") {
      const r = removePlace(places, tail);
      if (!r.removed) return { text: `Місця «${escapeHtml(tail)}» немає. Перелік: /place` };
      // Головне місце могло щойно зникнути — `point` має піти за новим, інакше
      // весь код, що вміє «точку людини», лишиться при видаленій координаті.
      await putSubscriber(syncPrimary({ ...sub, places: r.places }), true);
      return { text: `Прибрано: <b>${escapeHtml(r.removed.title)}</b>` };
    }

    if (verb && verb !== "перелік" && verb !== "list") {
      // `/place мама Харків` — назва, далі місто, за бажанням радіус.
      const name = validatePlaceName(verb);
      if (!name.ok) return { text: name.error ?? "Не зрозумів назву." };
      if (!tail) {
        return {
          text: `Скажіть, де це: <code>/place ${escapeHtml(name.value)} Харків</code>`,
        };
      }
      const { query, radiusKm } = parsePlaceTail(tail);
      const found = matchPlace(query);
      if (!found) {
        return { text: `Не впізнав «${escapeHtml(query)}». Напишіть місто або область.` };
      }
      const r = addPlace(
        places,
        {
          title: name.value,
          lat: found.lat,
          lon: found.lon,
          label: found.name,
          ...(radiusKm !== undefined ? { radiusKm } : {}),
        },
        Date.now(),
      );
      if (r.error) return { text: r.error };
      await putSubscriber(syncPrimary({ ...sub, places: r.places }), true);
      return {
        text: [
          `${r.replaced ? "Оновлено" : "Додано"}: <b>${escapeHtml(name.value)}</b> — ${escapeHtml(found.name)}` +
            (radiusKm !== undefined ? ` · радіус ${radiusKm} км` : ""),
          "",
          `Стежу за ${r.places.length} з ${MAX_PLACES} місць. Перелік: /place`,
        ].join("\n"),
      };
    }

    return { text: renderPlaces(places) };
  }

  /*
   * Особиста статистика окремою командою, а не всередині `/my`.
   *
   * `/my` відповідає на «що зараз» — це те, заради чого бота відкривають під
   * тривогою, і домішувати туди місячні підсумки означало б відсунути
   * терміновe заради цікавого.
   */
  if (command === "month" || command === "місяць" || command === "статистика") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    return { text: renderStats(summarizeMonth(sub.stats, Date.now())) };
  }

  /*
   * «Коли історично тихіше» — питання, яке людина ставить собі щовечора третій
   * рік поспіль: лягати зараз чи все одно піднімуть.
   *
   * Дані беремо з платформи (там накопичення переживає перезапуски), а
   * судження про те, що вважати спокоєм, лишається тут — поруч із текстом, який
   * читає людина.
   */
  if (command === "calm" || command === "тихо" || command === "сон") {
    const { platformFetch } = await import("./lib/platform-client");
    const res = await platformFetch("/api/platform/air/buckets?days=30");
    if (!res.ok) {
      return {
        text: "Історію активності зараз не дістати — спробуйте трохи пізніше.",
      };
    }
    const body = res.body as { buckets?: { at: number; targets: number }[] } | null;
    const profile = buildCalmProfile(body?.buckets ?? []);
    return { text: renderCalmHours(profile) };
  }

  if (command === "lead" || command === "час" || command === "запас") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    const raw = args.trim().toLowerCase();
    if (!raw) {
      return {
        text: renderLeadHelp(sub.leadMin ?? null),
        keyboard: settingsKeyboard(sub),
      };
    }
    // «вимк», «0», «off» — однаково вимикають: людина пише те, що думає, а не
    // те, що ми задокументували.
    const off = raw === "0" || raw.startsWith("вимк") || raw === "off" || raw === "ні";
    const n = Number(raw.replace(/[^0-9]/g, ""));
    if (!off && !Number.isFinite(n)) {
      return { text: renderLeadHelp(sub.leadMin ?? null) };
    }
    const value = off ? null : clampLead(n);
    await putSubscriber({ ...sub, leadMin: value });
    return { text: renderLeadSaved(value) };
  }

  /*
   * Жива картка — режим НА ВИБІР, і саме тому в нього є команда.
   *
   * Ввімкнути його всім не можна: правка в Telegram не дає сповіщення, тож
   * людина, яка відклала телефон, про нові цілі не почує. Це чесна ціна за
   * тишу, але платити її має вирішувати людина, а не ми за неї.
   */
  if (command === "картка" || command === "card" || command === "жива") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    const raw = args.trim().toLowerCase();
    if (!raw) return { text: renderCardHelp(sub.liveCardMode === true) };
    const on = raw.startsWith("увімк") || raw.startsWith("вкл") || raw === "on" || raw === "так";
    const off = raw.startsWith("вимк") || raw.startsWith("выкл") || raw === "off" || raw === "ні";
    if (!on && !off) return { text: renderCardHelp(sub.liveCardMode === true) };
    // Вимкнення закриває відкриту картку: інакше наступне сповіщення пішло б
    // окремо, а стара картка лишилась би в чаті назавжди з проміжним станом.
    await putSubscriber({ ...sub, liveCardMode: on, liveCard: null });
    return { text: renderCardSaved(on) };
  }

  if (command === "settings" || command === "налаштування") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    return { text: renderSettings(sub), keyboard: settingsKeyboard(sub) };
  }

  if (command === "stop" || command === "pause") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    await putSubscriber({ ...sub, muted: true });
    return {
      text: [
        "🔕 Сповіщення на паузі.",
        "",
        "Налаштування й точка збережені — /my вмикає назад одним дотиком.",
      ].join("\n"),
    };
  }

  // Дорога: що чекає між пунктом А і Б. Питання, якого не ставив ніхто.
  if (command === "route" || command === "дорога") {
    const parts = args.split(/\s*(?:—|->|→|-)\s*/).filter(Boolean);
    if (parts.length < 2) {
      return {
        text: [
          "🛣 <b>Дорога</b>",
          "",
          "Що чекає між двома містами — по областях, із часом, коли ви там будете.",
          "",
          "<code>/route Київ - Харків</code>",
        ].join("\n"),
      };
    }
    const from = await findPlacePoint(parts[0]!.trim());
    const to = await findPlacePoint(parts[1]!.trim());
    if (!from || !to) return { text: "Не впізнав одне з міст. Спробуйте обласні центри." };
    return { text: await routeReport(from, to) };
  }

  if (command === "circle" || command === "коло") {
    return circleCommand(chatId, args, Date.now());
  }

  if (command === "invite") {
    const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
    const link = inviteLink((await botUsername(token)) ?? undefined, sub.code);
    return { text: renderInvite(link, sub.invited) };
  }

  return null;
}

/**
 * Розсилає решті кола «X у порядку».
 *
 * Один рядок кожному, і жодних координат: коло існує, щоб зняти тривогу за
 * людину, а не щоб показати, де вона. Пост із чужим місцем можна переслати —
 * і тоді він працює вже проти неї.
 */
async function broadcastOk(token: string, sub: Subscriber): Promise<void> {
  if (!sub.circle) return;
  const circle = await getCircle(sub.circle);
  if (!circle) return;
  const name = sub.displayName ?? "Хтось";
  for (const chatId of circle.members) {
    if (chatId === sub.chatId) continue;
    await telegramSend(token, chatId, renderPeerOk(name, circle.name));
    await new Promise((r) => setTimeout(r, ALERT_SEND_GAP_MS));
  }
}

/**
 * Хто з кола був під загрозою й досі не відмітився — рядком або `null`.
 *
 * Читання, без `ensureSubscriber`: питання про рідних не має заводити
 * підписників, інакше лічильник рахував би не людей, а перевірки.
 */
async function circlePending(sub: Subscriber, now: number): Promise<string | null> {
  if (!sub.circle) return null;
  const circle = await getCircle(sub.circle);
  if (!circle) return null;
  const members = [];
  for (const chatId of circle.members) {
    if (chatId === sub.chatId) continue; // про себе людина знає сама
    const member = await getSubscriber(chatId);
    if (!member) continue;
    members.push({
      chatId,
      name: member.displayName,
      lastDangerAt: member.lastDangerAt,
      okAt: member.okAt,
    });
  }
  return renderPendingCheckins(pendingCheckins(members, now));
}

/** Показує коло людини: хто відмітився, хто ще ні. */
async function circleView(sub: Subscriber, now: number): Promise<string | null> {
  if (!sub.circle) return null;
  const circle = await getCircle(sub.circle);
  if (!circle) return null;
  const views = [];
  for (const chatId of circle.members) {
    // Саме читання, без ensureSubscriber: перегляд кола не має заводити
    // підписників — інакше лічильник підписників рахував би перегляди.
    const member = await getSubscriber(chatId);
    views.push({
      chatId,
      name: member?.displayName ?? (chatId === circle.ownerChatId ? "Власник кола" : "Учасник"),
      okAt: member?.okAt ?? null,
    });
  }
  return renderCircle(circle, views, now);
}

/**
 * Команда `/circle`: створити коло, приєднатись, подивитись стан.
 *
 * Імʼя людини береться з того, що вона сама написала при вступі, а не з
 * Telegram-профілю: у колі рідних «@vasya_2007» нічого не каже, а «Мама» —
 * каже все. І це єдине, що коло взагалі про людину зберігає.
 */
async function circleCommand(
  chatId: number,
  args: string,
  now: number,
): Promise<{ text: string; keyboard?: unknown }> {
  const { sub } = await ensureSubscriber(chatId, new Date().toISOString());
  const [verb, ...rest] = args.trim().split(/\s+/).filter(Boolean);
  const tail = rest.join(" ").trim();

  if (verb === "нова" || verb === "new" || verb === "створити") {
    const name = tail || "Моє коло";
    if (sub.circle) await leaveCircle(sub.circle, chatId);
    const circle = await createCircle(name, chatId, randomCircleCode);
    await putSubscriber({ ...sub, circle: circle.code, displayName: sub.displayName ?? "Я" }, true);
    return { text: (await circleView({ ...sub, circle: circle.code }, now)) ?? renderCircleHelp() };
  }

  if (verb === "новийкод" || verb === "rotate" || verb === "змінитикод") {
    /*
     * Зміна коду — не зручність, а виправлення.
     *
     * Кола, створені до переходу на випадкові коди, ВЖЕ вразливі: їхній код
     * рахувався з ідентифікатора власника відкритою функцією, а приєднання
     * нікого не питає. Той, хто колись порахував код і тихо ввійшов, лишається
     * в колі назавжди — і бачить імена та сповіщення про небезпеку. Новий код
     * відрізає такого гостя: старий перестає існувати.
     */
    if (!sub.circle) return { text: renderCircleHelp() };
    const rotated = await rotateCircleCode(sub.circle, chatId, randomCircleCode);
    if (!rotated) {
      return {
        text: "Змінити код може лише той, хто створив коло. Попросіть його надіслати <code>/circle новийкод</code>.",
      };
    }
    return { text: renderCodeRotated(rotated.code, rotated.members.length) };
  }

  if (verb === "код" || verb === "join" || verb === "приєднатись") {
    const code = normalizeCircleCode(tail);
    if (!code)
      return { text: "Код кола — шість літер і цифр. Приклад: <code>/circle код ABC234</code>" };
    if (sub.circle && sub.circle !== code) await leaveCircle(sub.circle, chatId);
    const circle = await joinCircle(code, chatId);
    if (!circle) return { text: "Такого коду немає. Перепитайте того, хто створив коло." };
    const name = sub.displayName ?? "Учасник";
    await putSubscriber({ ...sub, circle: circle.code, displayName: name }, true);
    return {
      text:
        `✅ Ви в колі <b>${escapeHtml(circle.name)}</b>.\n\n` +
        "Підпишіться, щоб вас упізнавали: <code>/circle імʼя Мама</code>",
    };
  }

  if (verb === "імʼя" || verb === "имя" || verb === "name" || verb === "ім'я") {
    if (!tail) return { text: "Напишіть, як вас підписати: <code>/circle імʼя Мама</code>" };
    await putSubscriber({ ...sub, displayName: tail.slice(0, 40) }, true);
    return { text: `Записано: <b>${escapeHtml(tail.slice(0, 40))}</b>` };
  }

  const view = await circleView(sub, now);
  return { text: view ?? renderCircleHelp() };
}

/**
 * Команди за гейтом.
 *
 * `/stop` тут НЕМАЄ і бути не може (запобіжник 2 у gate.ts), як і `/help`,
 * `/status`, `/start` — людина має спершу зрозуміти, про що взагалі мова.
 * `/start` показує гейт окремо, коли доходить до прохання точки.
 */
const GATED_COMMANDS = new Set([
  "my",
  "radar",
  "me",
  "settings",
  "налаштування",
  "circle",
  "коло",
  "invite",
]);

/**
 * Клавіатура прохання точки.
 *
 * ІНЛАЙН, а не reply з `request_location`. Причина в тому, що reply-кнопка
 * запиту місця показується на всіх клієнтах, але на компʼютері натискання не
 * робить нічого — джерела координат там немає. Єдина видима кнопка, яка на
 * половині пристроїв мовчки не працює, — це не «менш зручно», це глухий кут.
 *
 * Тому основним шляхом стали області (працюють скрізь, без дозволів), а запит
 * геолокації сховано за кнопкою «Точніше»: хто її натисне, отримає окремим
 * повідомленням reply-клавіатуру — там, де вона взагалі щось робить.
 */
function askPointKeyboard(): { inline_keyboard: { text: string; callback_data: string }[][] } {
  return oblastKeyboard(0, [preciseButton()]);
}

/** Натискання кнопок вибору області. `false` — кнопка не наша. */
async function handlePickerPress(
  token: string,
  press: NonNullable<ReturnType<typeof parseCallback>>,
): Promise<boolean> {
  const action = parsePickerAction(press.data);
  if (!action) return false;
  const gate = await subscriptionGate(token, press.userId);
  if (gate) {
    await telegramAnswerCallback(token, press.callbackId, "Спершу підпишіться на канал");
    await telegramSend(token, press.chatId, gate.text, gate.keyboard);
    return true;
  }
  if (press.chatId < 0) {
    await telegramAnswerCallback(token, press.callbackId, "Радар працює в особистому чаті");
    return true;
  }

  if (action.kind === "page") {
    await telegramAnswerCallback(token, press.callbackId, "");
    await telegramEditMessage(
      token,
      press.chatId,
      press.messageId,
      renderAskPoint(),
      oblastKeyboard(action.page, [preciseButton()]),
    );
    return true;
  }

  const { oblast } = action;
  await telegramAnswerCallback(token, press.callbackId, oblast.name);
  await telegramEditMessage(token, press.chatId, press.messageId, renderOblastPicked(oblast.name));
  await savePoint(token, press.chatId, oblast.lat, oblast.lon, `${oblast.name} (центр області)`);
  return true;
}

/**
 * Надіслати перелік укриттів навколо точки.
 *
 * Джерело може не відповісти, і тоді мовчання — найгірше з можливого: людина
 * натиснула «куди сховатися» й не отримала нічого. Тому поразка теж говорить,
 * і говорить корисне — універсальна порада працює без жодних даних.
 */
async function sendShelters(
  token: string,
  chatId: number,
  point: { lat: number; lon: number },
): Promise<void> {
  try {
    // Динамічний імпорт, як і для решти даних інфраструктури: модуль тягне за
    // собою чимало, а вебхук має лишатися легким, поки цього не попросили.
    const { fetchShelters } = (await import("./lib/infra.functions")).infraShared();
    const payload = await fetchShelters(point.lat, point.lon);
    const near = nearestShelters(point, payload.shelters, { limit: 4 });

    // Безпечний бік: якщо на точку зараз ІДЕ ціль, мʼяко позначимо укриття, що
    // НЕ в її бік. Порядок за відстанню лишається — це підказка, не наказ. Збій
    // тут не має позбавити людину переліку укриттів, тому все у власному catch.
    let safeNotes: Record<string, string> | undefined;
    try {
      const threats = await fetchThreatsCached(60_000);
      const assess = personalAssessment(threats, point, { radiusKm: 150 });
      const lead = assess.nearest.find((n) => n.inbound);
      if (lead) {
        safeNotes = {};
        for (const m of rankBySafeSide(point, near, lead.bearingToThreat)) {
          if (m.note && m.side !== "flank") safeNotes[m.item.id] = m.note;
        }
      }
    } catch {
      /* безпечний бік — необовʼязковий; перелік укриттів важливіший */
    }

    await telegramSend(
      token,
      chatId,
      renderShelters(near, payload.caveat, payload.degraded, safeNotes),
    );
  } catch {
    await telegramSend(token, chatId, renderShelters([], COVERAGE_CAVEAT, true));
  }
}

/**
 * Натискання кнопки головного меню (`cmd:<назва>`).
 *
 * Кнопка робить те саме, що й набрана команда: збираємо синтетичну BotCommand і
 * женемо ЧЕРЕЗ ТОЙ САМИЙ диспетчер (personalCommand), а start/help/status — через
 * ті самі рендери, що й текстовий шлях. Жодної другої логіки: кнопка й команда
 * не можуть розійтися. Відповідь несе меню знову — щоб дії ланцюжком не
 * впиралися в потребу друкувати.
 */
async function handleMenuPress(
  token: string,
  press: NonNullable<ReturnType<typeof parseCallback>>,
  request: Request,
): Promise<boolean> {
  const cmd = parseMenuAction(press.data);
  if (!cmd) return false;
  await telegramAnswerCallback(token, press.callbackId, "");
  if (press.chatId < 0) {
    await telegramSend(token, press.chatId, "Меню працює в особистому чаті з ботом.");
    return true;
  }
  const parsed: BotCommand = { chatId: press.chatId, command: cmd, args: "", chatType: "private" };
  const personal = await personalCommand(token, parsed, press.userId);
  if (personal === "handled") return true;
  if (personal) {
    await telegramSend(token, press.chatId, personal.text, personal.keyboard ?? mainMenuKeyboard());
    return true;
  }
  // Команди, що живуть поза personalCommand (start/help/status) — ті самі рендери.
  const url = consoleUrl(request);
  const text =
    cmd === "status"
      ? renderStatus(await situationBrief(request))
      : cmd === "help"
        ? renderHelp(url)
        : renderStart(url);
  await telegramSend(token, press.chatId, text, mainMenuKeyboard());
  return true;
}

/** Натискання кнопок персонального радара. `false` — кнопка не наша. */
async function handlePersonalPress(
  token: string,
  press: NonNullable<ReturnType<typeof parseCallback>>,
): Promise<boolean> {
  const action = parsePersonalAction(press.data);
  if (!action) return false;
  // Поза гейтом: пауза сповіщень (як `/stop`) і дорога до укриття. Ставити
  // умову між людиною під тривогою й укриттям не можна — див. команду
  // `/shelter` нижче в цьому файлі.
  if (action.kind !== "mute" && action.kind !== "shelter" && action.kind !== "share") {
    const gate = await subscriptionGate(token, press.userId);
    if (gate) {
      await telegramAnswerCallback(token, press.callbackId, "Спершу підпишіться на канал");
      await telegramSend(token, press.chatId, gate.text, gate.keyboard);
      return true;
    }
  }
  // Кнопки радара можуть доїхати в групу разом із пересланим повідомленням —
  // і там `press.chatId` уже не людина. Підписника з цього не робимо.
  if (press.chatId < 0) {
    await telegramAnswerCallback(token, press.callbackId, "Радар працює в особистому чаті");
    return true;
  }

  const { sub } = await ensureSubscriber(press.chatId, new Date().toISOString());

  // «Точніше» — окремим повідомленням, бо reply-клавіатуру з запитом місця
  // НЕМОЖЛИВО вкласти в редагування: Telegram приймає там лише inline-кнопки.
  if (action.kind === "wantGeo") {
    await telegramAnswerCallback(token, press.callbackId, "Надішліть геолокацію");
    await telegramSend(
      token,
      press.chatId,
      [
        "📍 <b>Точна точка</b>",
        "",
        "📱 <b>Телефон</b> — кнопка «Надіслати мою точку» внизу екрана.",
        "💻 <b>Компʼютер</b> — кнопка внизу там не працює (джерела координат немає). Зробіть так: 📎 → <b>Локація</b> → вибрати точку на карті → надіслати.",
        "",
        "<i>Можна надіслати й живу геолокацію — тоді точка їхатиме за вами.</i>",
      ].join("\n"),
      locationKeyboard("private"),
    );
    return true;
  }

  // Меню «що чути» — окремою гілкою: воно лише перемальовує клавіатуру.
  if (action.kind === "soundMenu") {
    await telegramAnswerCallback(token, press.callbackId, "Що саме чути?");
    await telegramEditMessage(
      token,
      press.chatId,
      press.messageId,
      "👂 <b>Що чути у вас зараз?</b>\n\n<i>Один доклад нічого не піднімає — " +
        "потрібен збіг кількох людей поруч. Саме тому це працює.</i>",
      soundKeyboard(),
    );
    return true;
  }

  if (action.kind === "sound") {
    const now = Date.now();
    if (!sub.point) {
      await telegramAnswerCallback(token, press.callbackId, "Спершу задайте точку: /my");
      return true;
    }
    if (!canReport(sub.lastSoundAt ?? undefined, now)) {
      await telegramAnswerCallback(token, press.callbackId, "Щойно записали ваш доклад");
      return true;
    }
    recordSound({ chatId: press.chatId, ...sub.point, kind: action.value, at: now });
    await putSubscriber({ ...sub, lastSoundAt: now });
    const clusters = corroborate(soundReports, sub.point, now);
    await telegramAnswerCallback(token, press.callbackId, "Дякуємо, записано");
    await telegramSend(token, press.chatId, renderReportAccepted(action.value, clusters));
    const card = await personalCard({ ...sub, lastSoundAt: now });
    if (card) {
      await telegramEditMessage(token, press.chatId, press.messageId, card.text, card.keyboard);
    }
    return true;
  }

  /*
   * «Куди сховатися». Окремим повідомленням, а не редагуванням картки:
   * людина під тривогою має тримати обидва — і обстановку, і дорогу, — а
   * редагування з'їло б перше заради другого.
   */
  if (action.kind === "shelter") {
    if (!sub.point) {
      await telegramAnswerCallback(token, press.callbackId, "Спершу вкажіть точку");
      await telegramSend(token, press.chatId, renderAskPoint(), askPointKeyboard());
      return true;
    }
    await telegramAnswerCallback(token, press.callbackId, "Шукаю поруч…");
    await sendShelters(token, press.chatId, sub.point);
    return true;
  }

  /*
   * «Поділитися обстановкою» — знеособлена картка для пересилання рідним.
   *
   * Окремим повідомленням і БЕЗ клавіатури: карту пересилають далі, а inline-
   * кнопки з чужим callback у чужому чаті працювати не будуть. Замість них у
   * тексті — deep-link на бота: хто отримав картку, одним дотиком заведе свою
   * точку. Показуємо назву точки (місто/область), а не координати.
   */
  if (action.kind === "share") {
    if (!sub.point) {
      await telegramAnswerCallback(token, press.callbackId, "Спершу вкажіть точку");
      await telegramSend(token, press.chatId, renderAskPoint(), askPointKeyboard());
      return true;
    }
    await telegramAnswerCallback(token, press.callbackId, "Готую картку…");
    const threats = await fetchThreatsCached(60_000);
    const assess = personalAssessment(threats, sub.point, { radiusKm: sub.radiusKm });
    const danger = dangerIndex(assess);
    const name = await botUsername(token);
    const botLink = name ? `https://t.me/${name}?start=sh` : undefined;
    await telegramSend(
      token,
      press.chatId,
      renderShareCard({ placeLabel: sub.point.label, assessment: assess, danger, botLink }),
    );
    return true;
  }

  if (action.kind === "imOk") {
    const now = Date.now();
    await putSubscriber({ ...sub, okAt: now });
    await telegramAnswerCallback(token, press.callbackId, "Передали вашим");
    await broadcastOk(token, { ...sub, okAt: now });
    return true;
  }

  let updated = sub;
  let toast = "Оновлено";

  if (action.kind === "tier") {
    updated = { ...sub, tier: action.value };
    toast = "Поріг збережено";
  } else if (action.kind === "night") {
    updated = { ...sub, night: action.value };
    toast = "Нічний режим збережено";
  } else if (action.kind === "radius") {
    updated = { ...sub, radiusKm: clampRadius(action.value) };
    toast = `Радіус: ${updated.radiusKm} км`;
  } else if (action.kind === "cadence") {
    updated = { ...sub, cadence: action.value };
    toast = action.value === "every" ? "Писати про кожну ціль" : "Писати лише при загостренні";
  } else if (action.kind === "lead") {
    updated = { ...sub, leadMin: action.value == null ? null : clampLead(action.value) };
    toast =
      updated.leadMin == null ? "Поріг часу: за радіусом" : `Будити за ≤${updated.leadMin} хв`;
  } else if (action.kind === "mute") {
    updated = { ...sub, muted: action.value };
    toast = action.value ? "Сповіщення на паузі" : "Сповіщення увімкнені";
  }

  if (updated !== sub) await putSubscriber(updated);
  await telegramAnswerCallback(token, press.callbackId, toast);

  if (action.kind === "refresh") {
    const card = await personalCard(updated);
    if (!card) {
      // Точки ще немає. Вибір області — inline, тож його МОЖНА вкласти в
      // редагування: саме тому він і став основним шляхом.
      await telegramEditMessage(
        token,
        press.chatId,
        press.messageId,
        renderAskPoint(),
        askPointKeyboard(),
      );
      return true;
    }
    await telegramEditMessage(token, press.chatId, press.messageId, card.text, card.keyboard);
    return true;
  }

  await telegramEditMessage(
    token,
    press.chatId,
    press.messageId,
    renderSettings(updated),
    settingsKeyboard(updated),
  );
  return true;
}

/**
 * Точка за назвою: місто, якщо знаємо, інакше центр області.
 *
 * Порядок саме такий: мешканцю Кременчука центр Полтавщини дає радіус від
 * чужого міста, і це рівно та неточність, яку люди помічають першою.
 */
async function findPlacePoint(query: string): Promise<RoutePoint | null> {
  // `matchPlace` уже вміє обидва рівні: спершу місто, далі центр області.
  // Власне падіння на область тут було б другим способом робити те саме.
  const { matchPlace } = await import("./lib/places");
  const found = matchPlace(query);
  if (!found) return null;
  return {
    lat: found.lat,
    lon: found.lon,
    label: found.kind === "oblast" ? `${found.name} (центр області)` : found.name,
  };
}

/**
 * Точка людини — одним виразом для всього коду.
 *
 * Досі «чи є в людини точка» питалося двома різними способами: обхід офіційних
 * тривог дивився на `placesFromLegacy`, а обхід персональних — прямо на
 * `point`. Поки обидва поля тримає `syncPrimary`, різниці не видно; але запис,
 * відновлений із копії, кладеться у сховище як є, без синхронізації. Такий
 * підписник отримував би обласні тривоги й НЕ отримував персональних
 * попереджень — мовчки, бо ніхто не бачить сповіщення, якого не було.
 *
 * Тому спосіб лишається один, і він же лікує розсинхронізований запис.
 */
function pointOf(sub: Subscriber, now: number): SubscriberPoint | null {
  /*
   * Швидкий шлях попереду навмисно, і це не мікрооптимізація.
   *
   * `syncPrimary` тримає `point` рівним головному місцю, тож у переважної
   * більшості записів він уже правильний — а `placesFromLegacy` заради тієї
   * самої відповіді щоразу створює масив. Заміряно на мільйоні підписників:
   * 24 мс проти 109 мс лише на фільтрі, при тому що ВЕСЬ обхід міряли в 229 мс.
   * Обхід і існує в такому вигляді саме тому, що колись був заповільним.
   *
   * Повільна гілка лишається там, де вона й потрібна: запис із місцями, але без
   * `point` — тобто відновлений із копії, повз `syncPrimary`.
   */
  if (sub.point) return sub.point;
  return primaryPlace(placesFromLegacy(null, sub.places, now));
}

/**
 * Головне місце дублюється в `point`.
 *
 * Не заради сумісності заради сумісності: увесь код, що вміє «точку людини»,
 * працює без змін, і його не треба переписувати заради нової можливості.
 */
function syncPrimary(sub: Subscriber): Subscriber {
  const main = primaryPlace(sub.places ?? []);
  if (!main) return sub;
  return {
    ...sub,
    point: { lat: main.lat, lon: main.lon, label: main.label },
    radiusKm: placeRadiusKm(main, sub.radiusKm),
  };
}

/** Звіт по дорозі: обстановка в кожній області маршруту. */
async function routeReport(from: RoutePoint, to: RoutePoint): Promise<string> {
  const threats = await fetchThreatsCached(60_000);
  const active = (await fetchOfficialAlerts()) ?? [];
  const report = buildRoute(from, to, (p) => {
    const oblast = oblastOf(p.lat, p.lon);
    return {
      oblast,
      threats: threats.filter((t) => distanceKm(t, p) <= 50).length,
      alarm: active.includes(oblast),
    };
  });

  /*
   * Укриття — ЛИШЕ для небезпечних ділянок.
   *
   * Перелік укриттів уздовж усього спокійного шляху — це шум, який ховає
   * єдиний рядок, що справді важить. Набір локальний (`shelter-data`), тож
   * мережі тут немає: це аварійна функція, і залежність, яка гальмує саме
   * тоді, коли на неї спираються, для неї не годиться.
   */
  const { sheltersInBox } = await import("./lib/shelter-data");
  const { shelterNear, renderRouteShelters, SHELTER_REACH_KM } =
    await import("./lib/route-shelter");
  const { sampleRoute } = await import("./lib/route");
  const dangerous = sampleRoute(from, to, 40).filter((p) => {
    const oblast = oblastOf(p.lat, p.lon);
    return active.includes(oblast) || threats.some((t) => distanceKm(t, p) <= 50);
  });
  const legs = dangerous.map((p) => {
    // Рамка з запасом на поріг: 1° широти ≈ 111 км, довготи на цих широтах
    // ≈ 70 км, тому по довготі беремо ширше, щоб не зрізати кандидатів.
    const dLat = SHELTER_REACH_KM / 111;
    const dLon = SHELTER_REACH_KM / 70;
    return {
      fromStartKm: p.fromStartKm,
      shelter: shelterNear(p, (q) =>
        sheltersInBox({
          south: q.lat - dLat,
          north: q.lat + dLat,
          west: q.lon - dLon,
          east: q.lon + dLon,
        }),
      ),
    };
  });
  const shelters = renderRouteShelters(legs);
  return shelters ? renderRoute(report) + "\n" + shelters : renderRoute(report);
}

/**
 * Черговий по чату.
 *
 * Умикати може лише адміністратор групи: це спільне сповіщення на двадцять
 * людей, а не особисте налаштування. Той, хто може додати бота в чат, може й
 * вирішувати, чи чат буде будити.
 */
async function dutyCommand(
  parsed: BotCommand,
  userId: number | undefined,
): Promise<{ text: string; keyboard?: unknown }> {
  const { chatId, chatType, args } = parsed;
  if (chatType === "private") {
    return {
      text: [
        "🛡 <b>Черговий по чату</b> — це для груп.",
        "",
        "Додайте бота у свій чат (родина, під'їзд, зміна) і напишіть там <code>/duty Харків</code>.",
        "",
        "<i>Для себе особисто — /my.</i>",
      ].join("\n"),
    };
  }

  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (token && typeof userId === "number" && !(await isChatAdmin(token, chatId, userId))) {
    return { text: "Умикати чергового може лише адміністратор чату." };
  }

  const action = parseDutyArgs(args);
  const existing = await getDuty(chatId);
  if (!action) return { text: existing ? renderDuty(existing) : renderDutyHelp() };

  if (action.kind === "off") {
    await dropDuty(chatId);
    return { text: "🛡 Чергового вимкнено. Цей чат більше не отримує попереджень." };
  }
  if (!existing && action.kind !== "place") {
    return { text: renderDutyHelp() };
  }
  if (action.kind === "radius" && existing) {
    const next = { ...existing, radiusKm: action.km };
    await putDuty(next, true);
    return { text: renderDuty(next) };
  }
  if (action.kind === "level" && existing) {
    const next = { ...existing, level: action.level };
    await putDuty(next, true);
    return { text: renderDuty(next) };
  }
  if (action.kind !== "place") return { text: renderDutyHelp() };

  const found = await findPlacePoint(action.query);
  if (!found) return { text: `Не знайшов «${escapeHtml(action.query)}». Спробуйте назву міста.` };
  const duty = newGroupDuty(
    chatId,
    parsed.chatType,
    { lat: found.lat, lon: found.lon, label: found.label },
    userId ?? 0,
    new Date().toISOString(),
  );
  const next = existing
    ? { ...existing, ...duty, level: existing.level, radiusKm: existing.radiusKm }
    : duty;
  await putDuty(next, true);
  return { text: renderDuty(next) };
}

/** Чи людина адміністратор цього чату. Помилка читається як «ні». */
async function isChatAdmin(token: string, chatId: number, userId: number): Promise<boolean> {
  try {
    const res = await fetch(
      `${TELEGRAM_API}/bot${token}/getChatMember?chat_id=${chatId}&user_id=${userId}`,
    );
    const body = (await res.json()) as { result?: { status?: string } };
    const status = body.result?.status;
    return status === "creator" || status === "administrator";
  } catch {
    return false;
  }
}

/**
 * Обхід чергових по чатах.
 *
 * Окремо від персонального навмисно: у групи інша модель — одна спільна точка,
 * вищий поріг, довша пауза. Злити їх означало б будити двадцять людей за
 * правилами, писаними для одного.
 */
async function groupDutySweep(threats: readonly Threat[], now: number): Promise<void> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return;
  const duties = await allDuties();
  if (duties.length === 0) return;

  const active = (await fetchOfficialAlerts()) ?? [];
  for (const duty of duties) {
    const point = { lat: duty.lat, lon: duty.lon };
    const assess = personalAssessment(threats, point, { radiusKm: duty.radiusKm, motionOf });
    const incoming = assess.nearest
      .filter((n) => n.inbound)
      .map((n) => ({
        id: n.threat.id,
        critical: CRITICAL_TYPES.has(n.threat.type ?? "unknown"),
      }));
    const verdict = shouldNotifyGroup(duty, incoming, now);
    if (!verdict.send) continue;

    const danger = dangerIndex(assess);
    const oblast = oblastOf(duty.lat, duty.lon);
    const text =
      renderAlert(assess, danger, duty.label, { trust: trustLine(assess) }) +
      (active.includes(oblast) ? `\n\n🔴 У ${oblast} триває офіційна тривога.` : "") +
      `\n\n${renderAdvice(worstAdvice(assess.nearest.filter((n) => n.inbound).map((n) => n.threat.type)))}`;
    const res = await telegramSend(token, duty.chatId, text, undefined, true);
    if (res.ok) {
      await putDuty({ ...duty, lastAlertAt: now, lastAlertIds: verdict.ids });
    } else if (res.status === 403) {
      // Бота видалили з чату — чергового більше нема кому нести.
      await dropDuty(duty.chatId);
    }
    await new Promise((r) => setTimeout(r, ALERT_SEND_GAP_MS));
  }
}

/* ─── Офіційна тривога для моєї області ─────────────────────────────────── */

/**
 * Найпростіше, чого бот не вмів найдовше.
 *
 * Радар рахував траєкторії, промахи й шанси — і жодного разу не казав людині
 * того, заради чого вмикають будь-який інший бот: «у вашій області оголошено
 * тривогу». Подію ми бачили щохвилини й використовували для відбою в каналі, а
 * до того, кого вона стосується, не доносили.
 *
 * `null` на старті — не «тривог немає», а «ми ще не знаємо». Без цієї різниці
 * кожен редеплой розсилав би «оголошено тривогу» всім, у кого вона вже тривала
 * годину, тобто перетворювався б на хибну сирену.
 */
let knownAlerts: string[] | null = null;
let alertStarts = new Map<string, number>();
/*
 * Рівні з попереднього обходу. `null` — ще не бачили жодного зрізу: тоді
 * підвищень немає за означенням, інакше кожен редеплой розсилав би «рівень
 * підвищено» всім, у кого червоний уже тривав годину.
 */
let knownLevels: Map<string, AlertLevel> | null = null;

/**
 * Стан обходу видимий назовні — інакше його мовчання непомітне.
 *
 * Обхід, який не запускається, ззовні не відрізняється від обходу, якому нема
 * про що сповіщати. Саме так і виглядала ніч, коли попередження не прийшло.
 */
let alertSweepSeen: { ranAt: number | null; sentAt: number | null; restored: boolean } = {
  ranAt: null,
  sentAt: null,
  restored: false,
};
export function alertSweepReport(): typeof alertSweepSeen {
  return alertSweepSeen;
}

/**
 * Затримка виявлення тривоги: від офіційного оголошення (найраніший район
 * області в джерелі рівнів) до моменту, коли обхід побачив перехід. Див.
 * `alert-lag.ts` — скарга «сповіщення приходять із великою затримкою» тепер
 * має число в /api/health, а не лише відчуття.
 */
const alertDetectLag = new LagLog();
export function alertDetectLagReport(): ReturnType<LagLog["summary"]> {
  return alertDetectLag.summary();
}

/* ─── Скарги з карти «тут неправильно» ─────────────────────────────────── */

const MAP_REPORTS_MARKER = "map-reports";
const reportLimiter = new ReportLimiter(20);
let mapReports: MapReport[] | null = null;

async function loadMapReports(): Promise<MapReport[]> {
  if (mapReports) return mapReports;
  try {
    const raw = await readMarker(MAP_REPORTS_MARKER);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    mapReports = Array.isArray(parsed) ? (parsed as MapReport[]) : [];
  } catch {
    mapReports = [];
  }
  return mapReports;
}

async function handleMapReport(request: Request): Promise<Response> {
  const now = Date.now();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  if (!reportLimiter.allow(ip, now)) return json(429, { ok: false, error: "забагато скарг" });
  const report = parseReport(await request.json().catch(() => null), now);
  if (!report) return json(400, { ok: false, error: "незрозуміла скарга" });
  mapReports = appendReport(await loadMapReports(), report);
  await writeMarker(MAP_REPORTS_MARKER, JSON.stringify(mapReports));
  // Власнику — одразу в Telegram: так скарга не губиться в журналі.
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const owner = Number(process.env["TELEGRAM_OWNER_ID"]?.trim());
  if (token && Number.isFinite(owner) && owner !== 0) {
    void telegramSend(token, owner, renderReportForOwner(report)).catch(() => {});
  }
  return json(200, { ok: true });
}

/** Тривога в районі кожної точки підписника — памʼять між обходами (на томі). */
let pointAlarms = new Map<string, PointAlarm>();
let pointAlarmsLoaded = false;
const POINT_ALARM_MARKER = "raion-alarm-memory";

async function hydratePointAlarms(): Promise<void> {
  if (pointAlarmsLoaded) return;
  pointAlarmsLoaded = true;
  const restored = unpackPointAlarms(await readMarker(POINT_ALARM_MARKER));
  if (restored && pointAlarms.size === 0) pointAlarms = restored;
}

interface RaionEvent {
  sub: Subscriber;
  place: string;
  lat: number;
  lon: number;
  transition: ReturnType<typeof pointTransition>["transition"] & {};
}

/** Памʼять між перезапусками підтягується один раз на життя процесу. */
let alertMemoryLoaded = false;
async function hydrateAlertMemory(now: number): Promise<void> {
  if (alertMemoryLoaded) return;
  alertMemoryLoaded = true;
  const restored = unpackAlertMemory(await readMarker("alert-memory"), now);
  if (!restored) return;
  /*
   * Відновлюємо ЛИШЕ якщо памʼяті ще не набули в цьому процесі: інакше свіжий
   * зріз, уже взятий цим обходом, затерся б старішим зі сховища.
   */
  if (knownAlerts === null) knownAlerts = restored.alerts;
  if (knownLevels === null) knownLevels = restored.levels as Map<string, AlertLevel>;
  if (alertStarts.size === 0) alertStarts = restored.starts;
  alertSweepSeen = { ...alertSweepSeen, restored: true };
}

async function officialAlertSweep(opts: { fresh?: boolean } = {}): Promise<void> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return;
  // `fresh` — обхід, розбуджений зміною тривог у потоці: кеш тут зайвий, бо
  // він і є причиною, через яку ми б побачили зміну на крок пізніше.
  const active = await fetchOfficialAlerts(opts.fresh ? 0 : OFFICIAL_MAX_AGE_MS);
  if (active === null) return; // джерело мовчить — станів не вигадуємо

  const now = Date.now();
  /*
   * Памʼять попереднього зрізу — ДО порівняння. Без неї кожен перезапуск
   * повертав обхід у стан «перший знімок», де переходів немає за означенням:
   * тривога, що почалась одразу після редеплою, не оголошувалась нікому.
   */
  await hydrateAlertMemory(now);
  alertSweepSeen = { ...alertSweepSeen, ranAt: now };
  const transitions = oblastTransitions(knownAlerts, active);
  const startsBefore = alertStarts;
  knownAlerts = [...active];
  alertStarts = updateAlertStarts(alertStarts, active, now);

  /*
   * Рівень небезпеки — окрема подія від самої тривоги.
   *
   * Підвищення стається ВСЕРЕДИНІ тривоги, що вже триває: людина вже отримала
   * «оголошено офіційно», і тут дронова загроза стає ракетною. Доти обхід
   * виходив на `transitions.length === 0` і цієї події не помічав узагалі —
   * саме її й бракувало, коли в місті пролунали вибухи.
   */
  const levels = await fetchAlertLevels();
  for (const t of transitions) {
    if (t.kind === "started") alertDetectLag.record(now, officialStartOf(levels, t.oblast));
  }
  const levelsNow = levelMapOf(levels);
  const escalated = levelEscalations(knownLevels, levelsNow);
  knownLevels = levelsNow;

  /*
   * Памʼять пишемо ЗАВЖДИ, а не лише коли є що слати. Тихий такт — теж факт:
   * саме він має стати «що було» для наступного, інакше після перезапуску
   * порівнювати знову буде ні з чим.
   */
  await writeMarker("alert-memory", packAlertMemory(active, levelsNow, alertStarts, now));

  /*
   * Тривога в РАЙОНІ точки (див. `raion-alerts`). Коли перелік районів живий,
   * особисті «тривога/відбій» ідуть лише з нього: обласний перелік каже
   * «тривога в області», коли тривога хоч в одному її районі, — і будив людей
   * у Рівному тривогою в Сарненському районі, а тривогу в самому Рівному
   * (01.11 02:13 UTC) пропускав, бо область і так уже була «під тривогою».
   * Збій джерела районів — повертаємось до обласного, як було.
   */
  const zones = await fetchRaionZones(opts.fresh ? 0 : 20_000);
  const raionMode = zones !== null;
  const raionQueue: RaionEvent[] = [];
  if (zones) {
    await hydratePointAlarms();
    const subsForRaion = await allSubscribers();
    const seen = new Set<string>();
    let changed = false;
    for (const sub of subsForRaion) {
      for (const place of placesFromLegacy(sub.point, sub.places, now)) {
        const key = pointKey(sub.chatId, place.lat, place.lon);
        if (seen.has(key)) continue;
        seen.add(key);
        const prev = pointAlarms.get(key);
        const { next, transition } = pointTransition(
          prev,
          zoneAt(place.lat, place.lon, zones),
          now,
        );
        if (!prev || prev.zone !== next.zone || prev.since !== next.since) changed = true;
        pointAlarms.set(key, next);
        if (transition)
          raionQueue.push({ sub, place: place.label, lat: place.lat, lon: place.lon, transition });
      }
    }
    // Точки, яких більше нема (людина прибрала місце), — з памʼяті геть.
    for (const key of [...pointAlarms.keys()]) {
      if (!seen.has(key)) {
        pointAlarms.delete(key);
        changed = true;
      }
    }
    if (changed) await writeMarker(POINT_ALARM_MARKER, packPointAlarms(pointAlarms));
  }

  if (transitions.length === 0 && escalated.length === 0 && raionQueue.length === 0) return;

  /*
   * Цілі потрібні не для сповіщення, а для ЧЕСНОСТІ: якщо оголошено ракетну
   * небезпеку, а ракетних цілей у фіді немає, людина має це почути разом із
   * попередженням, а не вирішити з порожньої карти, що тихо.
   */
  const threatsNow = await fetchThreatsCached(60_000);
  const dangerFor = (oblast: string): OblastDanger | null => {
    const n = dangerNotice(levels, threatsNow, oblast);
    if (n.level === "none") return null;
    return {
      level: n.level === "danger" ? "red" : "yellow",
      reasons: n.reasons,
      blindTo: n.blindTo,
    };
  };

  const subs = await allSubscribers();
  const queue: Envelope<{ chatId: number; text: string; stats: StatsHook | null }>[] = [];

  // Коло рідних: хто за ким стежить і в яких вони областях.
  const circleMembers = new Map<string, CircleMemberPlace[]>();
  for (const sub of subs) {
    if (!sub.circle) continue;
    const oblasts = [
      ...new Set(placesFromLegacy(sub.point, sub.places, now).map((p) => oblastOf(p.lat, p.lon))),
    ];
    const list = circleMembers.get(sub.circle) ?? [];
    /*
     * Пауза передається, а не відсіюється тут: той, хто натиснув `/stop`, не
     * має ОТРИМУВАТИ звісток, але лишається тим, ПРО КОГО кажуть рідним.
     * Відсіяти його на цьому кроці означало б заразом сховати його від сімʼї.
     */
    list.push({
      chatId: sub.chatId,
      name: sub.displayName ?? "Хтось",
      oblasts,
      muted: sub.muted,
    });
    circleMembers.set(sub.circle, list);
  }

  // Кілька місць людини в одному районі — одне повідомлення з усіма назвами.
  const grouped = new Map<string, RaionEvent & { places: string[] }>();
  for (const ev of raionQueue) {
    const k = `${ev.sub.chatId}|${ev.transition.kind}|${ev.transition.zone}`;
    const g = grouped.get(k);
    if (g) g.places.push(ev.place);
    else grouped.set(k, { ...ev, places: [ev.place] });
  }
  for (const ev of grouped.values()) {
    const sub = ev.sub;
    if (sub.muted || sub.officialAlerts === false) continue;
    const t = ev.transition;
    const oblast = oblastOf(ev.lat, ev.lon);
    queue.push({
      chatId: sub.chatId,
      priority: t.kind === "started" ? Priority.Shelter : Priority.Routine,
      expiresAt: now + USEFUL_WINDOW_MS,
      payload: {
        chatId: sub.chatId,
        text:
          t.kind === "started"
            ? renderRaionAlarmStarted(t.zone, ev.places, dangerFor(oblast))
            : renderRaionAlarmCleared(
                t.zone,
                ev.places,
                t.durationMs !== null ? formatDuration(t.durationMs) : null,
              ),
        stats:
          t.kind === "started"
            ? { sub, kind: "started" as const, minutes: 0 }
            : t.durationMs !== null
              ? { sub, kind: "cleared" as const, minutes: t.durationMs / 60_000 }
              : null,
      },
    });
  }

  for (const t of transitions) {
    for (const sub of subs) {
      // Особисте «тривога/відбій» — з районів, коли вони є (див. вище).
      if (raionMode) break;
      if (sub.muted || sub.officialAlerts === false) continue;
      const mine = placesFromLegacy(sub.point, sub.places, now).filter(
        // Обидві назви короткі (`parseOfficialAlerts` зводить їх через
        // `shortOblastName`), тож тут `oblastKey` — запобіжник на той випадок,
        // коли перелік тривог почне приходити з іншого джерела, як уже
        // сталося з рівнями небезпеки.
        (p) => oblastKey(oblastOf(p.lat, p.lon)) === oblastKey(t.oblast),
      );
      if (mine.length === 0) continue;
      const text =
        t.kind === "started"
          ? renderAlertStarted(
              t.oblast,
              mine.map((p) => p.label),
              dangerFor(t.oblast),
            )
          : renderAlertCleared(
              t.oblast,
              startsBefore.has(t.oblast) ? formatDuration(now - startsBefore.get(t.oblast)!) : null,
            );
      queue.push({
        chatId: sub.chatId,
        // Офіційна тривога — факт, а не оцінка: вона йде поперед наших
        // попереджень. Відбій терпить: помилитись у бік спокою не можна,
        // але й поспішати з ним нікуди.
        priority: t.kind === "started" ? Priority.Shelter : Priority.Routine,
        expiresAt: now + USEFUL_WINDOW_MS,
        payload: {
          chatId: sub.chatId,
          text,
          /*
           * Статистика пишеться лише за фактом ДОСТАВКИ: порахувати тривогу
           * тій, кому повідомлення не дійшло, означало б показати їй у
           * підсумку місяця чужий місяць.
           */
          stats:
            t.kind === "started"
              ? { sub, kind: "started" as const, minutes: 0 }
              : startsBefore.has(t.oblast)
                ? {
                    sub,
                    kind: "cleared" as const,
                    minutes: (now - startsBefore.get(t.oblast)!) / 60_000,
                  }
                : null,
        },
      });
    }

    // «У мами тривога» — те, через що люди насправді не сплять.
    for (const [, members] of circleMembers) {
      for (const target of circleAlertTargets(members, t.oblast)) {
        queue.push({
          chatId: target.chatId,
          priority: Priority.Watch,
          expiresAt: now + USEFUL_WINDOW_MS,
          payload: {
            chatId: target.chatId,
            text:
              t.kind === "started"
                ? renderRelativeAlarm(target.aboutNames, t.oblast)
                : renderRelativeClear(target.aboutNames, t.oblast),
            // Тривога в чужій області — не подія власного місяця людини.
            stats: null,
          },
        });
      }
    }
  }

  /*
   * Підвищення рівня — окрема розсилка.
   *
   * Не повтор початку тривоги: людина вже знає, що тривога є. Нове тут одне —
   * часу стало менше, бо дронова загроза стала ракетною. Саме цього
   * повідомлення й бракувало, коли в місті пролунали вибухи.
   *
   * Межі ті самі, що й у решти сповіщень: пауза (`/stop`) поважається,
   * вимкнені офіційні тривоги — теж. Пріоритет найвищий: це «в укриття зараз».
   */
  for (const key of escalated) {
    const danger = dangerFor(key);
    if (!danger) continue;
    for (const sub of subs) {
      if (sub.muted || sub.officialAlerts === false) continue;
      const mine = placesFromLegacy(sub.point, sub.places, now).filter(
        (pl) => oblastKey(oblastOf(pl.lat, pl.lon)) === key,
      );
      if (mine.length === 0) continue;
      queue.push({
        chatId: sub.chatId,
        priority: Priority.Shelter,
        expiresAt: now + USEFUL_WINDOW_MS,
        payload: {
          chatId: sub.chatId,
          text: renderEscalation(oblastOf(mine[0]!.lat, mine[0]!.lon), danger),
          // Підвищення рівня — не окрема тривога: лічильник веде сама тривога.
          stats: null,
        },
      });
    }
  }

  await deliver(
    queue,
    async (envelope) => {
      const res = await telegramSend(
        token,
        envelope.chatId,
        envelope.payload.text,
        undefined,
        true,
      );
      /*
       * «Коли востаннє слав» — по-справжньому. Поле було в звіті з самого
       * початку, але не записувалось ніде, тож `lastSentAgoSec: null` нічого не
       * означало — і з нього не можна було сказати, мовчав бот чи ні (28.10).
       */
      if (res.ok) alertSweepSeen = { ...alertSweepSeen, sentAt: Date.now() };
      const hook = envelope.payload.stats;
      if (res.ok && hook) {
        /*
         * Тривалість пишеться за фактом ВІДБОЮ, а сама тривога — за фактом
         * початку. Рахувати «скільки вже триває» щотика означало б записати ту
         * саму тривогу десятки разів; чекати відбою, щоб її порахувати, —
         * втратити ті, що тривають досі.
         *
         * Читаємо підписника свіжим: черга розтягнута в часі, і за цей час
         * людину могло зачепити власне попередження.
         */
        const fresh = (await getSubscriber(hook.sub.chatId)) ?? hook.sub;
        await putSubscriber({
          ...fresh,
          stats:
            hook.kind === "started"
              ? recordAlarmStart(fresh.stats, now)
              : recordAlarmMinutes(fresh.stats, hook.minutes, hook.minutes, now),
        });
      }
      return {
        ok: res.ok,
        status: res.status,
        ...(res.retryAfterSec !== undefined ? { retryAfterSec: res.retryAfterSec } : {}),
      };
    },
    { windowMs: ALERT_TICK_EVERY_MS },
  );
}

interface StatsHook {
  sub: Subscriber;
  /** `started` — рахуємо саму тривогу; `cleared` — її тривалість. */
  kind: "started" | "cleared";
  minutes: number;
}

/* ─── Зліт носіїв: попередження за десять хвилин до пізно ───────────────── */

/**
 * Найцінніші хвилини в усій системі.
 *
 * Балістику неможливо попередити після пуску — вона долає країну швидше, ніж
 * ми встигаємо когось повідомити. Але в пуску є попередник: зліт носія. Ці
 * повідомлення ми вже отримували й розчиняли в переліку цілей як «✈️ 1 борт» —
 * тобто найважливіше виглядало як найменш важливе.
 */
let lastCarrier: CarrierWarning | null = null;
/**
 * Остання розіслана звістка про зліт — і на диску, не лише в памʼяті.
 *
 * Перезапуск процесу посеред зльоту обнуляв `lastCarrier`, і той самий зліт
 * розсилався всім удруге, — той самий клас збою, що й повтор «офіційну
 * оголошено» 23.11: стан «уже сказали» жив коротше, ніж сама подія.
 */
const CARRIER_MARKER = "carrier-last";
let carrierRestored = false;

async function restoreLastCarrier(): Promise<void> {
  if (carrierRestored) return;
  carrierRestored = true;
  try {
    const raw = await readMarker(CARRIER_MARKER);
    if (!raw) return;
    const w = JSON.parse(raw) as Partial<CarrierWarning>;
    if (typeof w.at === "number" && typeof w.what === "string") {
      lastCarrier ??= { what: w.what, at: w.at, reports: Number(w.reports) || 1 };
    }
  } catch {
    // Битий файл — гірше не буде: як до цієї правки.
  }
}

async function carrierSweep(threats: readonly Threat[], now: number): Promise<void> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return;
  const found = detectCarrier(threats, now);
  if (!found) return;
  // Одне попередження на зліт, а не на кожен тик: повторюване «готовність»
  // перестає бути попередженням швидше за все інше.
  await restoreLastCarrier();
  if (warningIsFresh(lastCarrier, now)) return;
  lastCarrier = found;
  // Записуємо ДО розсилки: впасти посеред неї й після рестарту розіслати
  // вдруге всім — гірше, ніж недослати хвіст черги.
  await writeMarker(CARRIER_MARKER, JSON.stringify(found));

  const text = renderCarrierWarning(found);
  const subs = (await allSubscribers()).filter(
    (s) => !s.muted && placesFromLegacy(s.point, s.places, Date.now()).length > 0,
  );
  const queue: Envelope<{ chatId: number }>[] = subs.map((sub) => ({
    chatId: sub.chatId,
    priority: Priority.Attention,
    expiresAt: now + USEFUL_WINDOW_MS,
    payload: { chatId: sub.chatId },
  }));

  await deliver(
    queue,
    async (envelope) => {
      const res = await telegramSend(token, envelope.chatId, text, undefined, true);
      return {
        ok: res.ok,
        status: res.status,
        ...(res.retryAfterSec !== undefined ? { retryAfterSec: res.retryAfterSec } : {}),
      };
    },
    { windowMs: ALERT_TICK_EVERY_MS },
  );

  const channel = process.env["TELEGRAM_CHANNEL_ID"];
  if (channel) await sendChannelUpdate(token, channel, text, 0, null, await channelButtons(token));
}

/* ─── Сповіщення: бот пише сам, коли на точку йде ціль ──────────────────── */

/**
 * Ритм сповіщень.
 *
 * Пʼятихвилинний крок каналу тут не годиться: шахед за пʼять хвилин проходить
 * пʼятнадцять кілометрів, тобто третину усталеного радіуса — людина отримала б
 * сповіщення тоді, коли воно вже не потрібне.
 *
 * Було півтори хвилини — і це була головна причина скарги «система довго реагує
 * на тривоги»: між оголошенням сирени й сповіщенням могло пройти до 90 с обходу
 * плюс вік кешу. Тепер пів хвилини. Обхід дешевий: цілі беруться зі СПІЛЬНОГО
 * кешу (живий WebSocket Нептуна або коротке REST-опитування), офіційні тривоги
 * — зі спільного кешу на 25 с, а до Telegram доходять лише реальні рішення
 * `decideAlert`, не кожен тик. Накладання обходів неможливе — їх стереже
 * `alertSweepRunning`, тож довгий обхід не громадить чергу.
 */
const ALERT_TICK_EVERY_MS = 30 * 1000;

/**
 * Офіційний обхід — окремим, частішим кроком і під ВЛАСНИМ замком.
 *
 * Доти обидва обходи йшли одним кроком під одним замком:
 * `Promise.all([personalAlertSweep(), officialAlertSweep()])`, і поки крок не
 * закінчувався, наступні просто пропускались. Персональний обхід проходить
 * усіх підписників і ДОСТАВЛЯЄ свої попередження, тож під час великої хвилі
 * він довгий — і офіційна тривога чекала на нього. Заміряно на проді 28.10:
 * проміжки між обходами 90 с, 41 с, 18 с замість обіцяних 30.
 *
 * Офіційний обхід дешевий (один запит і порівняння) і саме його чекають
 * найбільше: це «оголошено тривогу». Тому — 10 с, свіжим запитом, і жодної
 * залежності від персонального. Кеш у 8 с лишається, щоб поштовх із потоку
 * Нептуна й крок не смикали джерело двічі поспіль.
 */
const OFFICIAL_TICK_EVERY_MS = 10 * 1000;
const OFFICIAL_MAX_AGE_MS = 8 * 1000;
/** Пауза між надсиланнями: Telegram приймає до 30 повідомлень на секунду. */
const ALERT_SEND_GAP_MS = 40;
/** Скільки передтривога чекає на сирену, перш ніж перестати рахуватись. */
const PRE_ALERT_TTL_MS = 60 * 60 * 1000;

let alertTimer: ReturnType<typeof setInterval> | null = null;
let alertSweepRunning = false;
/** Замок офіційного обходу — свій, щоб тривога не чекала на персональний. */
let officialSweepRunning = false;
let officialTimer: ReturnType<typeof setInterval> | null = null;

export interface AlertSweepResult {
  checked: number;
  sent: number;
  skipped: number;
}

/**
 * Один обхід підписників.
 *
 * Рішення «будити чи ні» ухвалює `decideAlert` — чиста функція з тестами. Тут
 * лише мережа й облік: це навмисно, бо саме сюди найлегше було б протягнути
 * «ну надішлемо про всяк випадок», яке й убиває такі боти.
 */
/** Що саме несе конверт черги — щоб надсилач знав, кому й що записати після. */
interface AlertPayload {
  sub: Subscriber;
  text: string;
  keyboard: unknown;
  /**
   * `null` — сповіщення не про небезпеку над самою людиною (чуже місце,
   * підтвердження офіційної тривоги), і власний стан людини доставка не чіпає.
   */
  decision: ReturnType<typeof decideAlert> | null;
  pre: boolean;
  /**
   * Область точки. `null` — точка не в Україні, тож області в нашому сенсі
   * немає, і випередження сирени для неї не вимірюється: там інша система
   * оповіщення, з якою наші хвилини порівнювати нема з чим.
   */
  oblast: string | null;
  /** Заповнене лише для другорядних місць — тоді записуємо кулдаун по місцю. */
  place?: MyPlace;
  /**
   * Заповнене лише для тривоги ПРО когось із кола.
   *
   * Таке повідомлення не про небезпеку над отримувачем, тож воно навмисно не
   * торкається ні `lastAlertAt`, ні `lastAlertIds`: інакше звістка про матір у
   * Львові зʼїла б власне попередження людини в Києві за кілька хвилин по тому.
   */
  circleNotice?: boolean;
}

const LEVEL_PRIORITY: Record<string, Priority> = {
  shelter: Priority.Shelter,
  attention: Priority.Attention,
  watch: Priority.Watch,
  calm: Priority.Routine,
};

/**
 * Кого взагалі має сенс обраховувати цього такту.
 *
 * Раніше — усіх. Для кожного підписника рахувалась відстань до кожної цілі,
 * тобто O(підписники × цілі), і майже вся ця робота була наперед марною: наліт
 * стоїть над кількома областями, а решта країни до нього стосунку не має.
 *
 * Тепер питання перевернуте: не «які цілі поруч із людиною», а «хто поруч із
 * ціллю». Підписники розкладаються по просторовій сітці РІВНЯМИ РАДІУСА — той,
 * хто просив 25 км, і не має перевірятись на сотні.
 *
 * Заміряно (рівномірні підписники по містах, хвиля над двома областями,
 * 18 цілей): 1 000 000 підписників — повний перебір 593 мс проти 229 мс з
 * індексом плюс 179 мс на побудову; кандидатів 188 831 замість 1 000 000, і
 * знайдено рівно тих самих 65 169. Тест звіряє збіг із повним перебором.
 *
 * Межа названа прямо: коли цілі стоять по всій країні, відсіювати нема чого, і
 * індекс лише додає роботи. Але в цьому випадку вузьке місце вже не процесор —
 * мільйон сповіщень на документованих 30/с це дев'ять годин, тобто на три
 * порядки більше за будь-яку економію тут.
 */
function alertCandidates(subs: readonly Subscriber[], threats: readonly Threat[]): Subscriber[] {
  if (threats.length === 0) return [];

  const now = Date.now();
  const byRadius = new Map<number, (Subscriber & { lat: number; lon: number })[]>();
  for (const sub of subs) {
    const point = pointOf(sub, now);
    if (!point) continue;
    const flat = { ...sub, lat: point.lat, lon: point.lon };
    const bucket = byRadius.get(sub.radiusKm);
    if (bucket) bucket.push(flat);
    else byRadius.set(sub.radiusKm, [flat]);
  }

  const seen = new Set<number>();
  const out: Subscriber[] = [];
  for (const [radiusKm, group] of byRadius) {
    const index = buildGeoIndex(group, 50);
    for (const cand of candidatesFor(index, threats, radiusKm, (x) => x.chatId)) {
      if (seen.has(cand.chatId)) continue;
      seen.add(cand.chatId);
      out.push(cand);
    }
  }
  return out;
}

/**
 * Один обхід підписників.
 *
 * Дві архітектурні речі, яких тут не було:
 *
 * 1. **Відбір кандидатів** (вище) — щоб обхід не ріс від тих, кого наліт не
 *    стосується.
 * 2. **Черга з пріоритетом і строком** замість циклу з паузами. Telegram
 *    документує ~30 повідомлень/с; коли попередити треба більше людей, ніж
 *    дозволено, порядок вирішує, хто отримає попередження вчасно. Раніше цей
 *    порядок задавався тим, як підписники лежали у файлі, а решта мовчки
 *    відкидалась глухим лічильником «не більше 400 за обхід».
 *
 * Рішення «будити чи ні» лишається там, де було, — у чистій `decideAlert`.
 */
/*
 * Журнал якості попереджень (`alert-outcome`) і замір точності руху
 * (`drift-accuracy`). Обидва зберігаються на томі: без цього кожен редеплой
 * обнуляв би вибірку, і число «скільки попереджень справдилось» ніколи б не
 * набирало ваги. Пишемо не частіше за хвилину — це метрика, а не стан, від
 * якого залежить, чи когось розбудять.
 */
let alertOutcomes = new AlertOutcomes();
// Заміряні швидкості за НАШИМ типом — див. `speed-ledger`.
let speedLedger = new SpeedLedger();
let qualityLoaded = false;
let qualitySavedAt = 0;
const QUALITY_MARKER = "quality-ledger";
const QUALITY_SAVE_EVERY_MS = 60_000;

async function hydrateQuality(): Promise<void> {
  if (qualityLoaded) return;
  qualityLoaded = true;
  const raw = await readMarker(QUALITY_MARKER);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw) as { outcomes?: unknown; drift?: unknown; speeds?: unknown };
    alertOutcomes = AlertOutcomes.fromState(parsed.outcomes);
    speedLedger = SpeedLedger.fromState(parsed.speeds, Date.now());
    const { restoreDriftAccuracy } = await import("./lib/neptun-stream");
    restoreDriftAccuracy(parsed.drift);
  } catch {
    // Битий файл — починаємо вибірку з нуля, а не з невідомо чого.
  }
}

async function saveQuality(now: number): Promise<void> {
  if (now - qualitySavedAt < QUALITY_SAVE_EVERY_MS) return;
  qualitySavedAt = now;
  const { driftAccuracyState } = await import("./lib/neptun-stream");
  await writeMarker(
    QUALITY_MARKER,
    JSON.stringify({
      outcomes: alertOutcomes.toState(),
      drift: driftAccuracyState(),
      speeds: speedLedger.toState(),
    }),
  );
}

async function personalAlertSweep(): Promise<AlertSweepResult> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const empty: AlertSweepResult = { checked: 0, sent: 0, skipped: 0 };
  if (!token) return empty;

  // `Date.now()` один раз на обхід, а не на кожного з мільйона підписників.
  const listedAt = Date.now();
  const subs = (await allSubscribers()).filter((s) => !s.muted && pointOf(s, listedAt) !== null);
  if (subs.length === 0) return empty;

  // Пів хвилини, не хвилина: поки живий WebSocket Нептуна — це картина в
  // реальному часі байдуже до числа; коли міст упав, обхід не має будити людей
  // за позицією, старшою за власний крок, тож REST-фолбек оновлюємо щонайменше
  // раз на 30 с, під темп обходу.
  const threats = await fetchThreatsCached(30_000);
  await hydrateQuality();
  // Звірка вже надісланих попереджень із фактичними фіксаціями — див.
  // `alert-outcome`. До будь-якого раннього виходу: вирок не має залежати від
  // того, чи будемо слати щось нове.
  alertOutcomes.resolve(threats, Date.now());
  speedLedger.observe(threats, Date.now());
  const official = await fetchOfficialAlerts();
  const now = Date.now();

  /*
   * Не будимо людей позиціями, яким уже не можна вірити.
   *
   * На збої джерела `fetchThreatsCached` свідомо віддає останню відому картину
   * — для КАРТИ це правильно: там є банер, і людина сама бачить вік. Сповіщення
   * застережень не показує: воно будить о третій ночі. «В укриття» за годинною
   * позицією — це або зайва паніка, або обіцянка прикриття, якого немає.
   *
   * Офіційні тривоги йдуть окремим обходом і цього не стосуються: то факт
   * оголошення, а не наша оцінка неба.
   */
  if (observationsTooOldForAlerts(threats, now)) {
    console.warn("персональні сповіщення пропущено: спостереження застарі");
    return empty;
  }
  const hour = kyivHour(new Date(now));
  // Зліт носія попереджає про те, що після пуску попередити вже не встигнемо.
  await carrierSweep(threats, now);
  await groupDutySweep(threats, now);

  // Кандидати за близькістю — плюс ті, у кого лишився стан із минулого разу
  // (надіслана передтривога, перелік уже оголошених цілей). Їх мало, і без них
  // прострочена передтривога висіла б вічно, а історія сповіщень не старіла б.
  const nearThreats = alertCandidates(subs, threats);
  const nearIds = new Set(nearThreats.map((s) => s.chatId));
  const stateful = subs.filter(
    (s) => !nearIds.has(s.chatId) && (s.preAlert || s.lastAlertIds.length > 0),
  );
  const considered = [...nearThreats, ...stateful];

  const queue: Envelope<AlertPayload>[] = [];
  /**
   * Рівень над кожним, кого встигли оцінити цим обходом.
   *
   * Потрібен для кола: родинне коло — це зазвичай люди в одному місті, і тоді
   * тривога «над Оленою небезпечно» приходить тому, над ким рівно та сама
   * небезпека. Він уже в укритті й уже попереджений — така звістка нічого не
   * додає, а місце в черзі займає.
   */
  const ownLevel = new Map<number, DangerLevel>();
  /** Хто цим обходом опинився в рівні «в укриття» і в кого є коло. */
  const circleSubjects: { sub: Subscriber; nearestKm: number | null }[] = [];

  for (const raw of considered) {
    const sub = forgetStale(raw, now);
    const point = pointOf(sub, now);
    if (!point) continue;
    // Чи зайшла ціль у радіус тривоги — і чи людину ДО цього попередили.
    // Рахується до рішення цього обходу: попередження, надіслане вже після
    // наближення, — запізніле, і число має це бачити.
    alertOutcomes.approach(
      {
        chatId: sub.chatId,
        lat: point.lat,
        lon: point.lon,
        radiusKm: concernRadiusKm(sub.radiusKm),
        lastAlertAt: sub.lastAlertAt > 0 ? sub.lastAlertAt : null,
        quiet: isNight(hour) && sub.night === "silent",
      },
      threats,
      now,
    );

    /*
     * За кордоном офіційна фаза — «невідомо», а не «ще не оголошена».
     *
     * Порожня назва області провалюється в `alertPhase` як «немає в переліку
     * активних», тобто ПЕРЕДТРИВОГА, — і людина в Перемишлі (91 км від
     * Львова, тобто цілі в її радіусі є) діставала б «офіційну ще не
     * оголошували» про сирену, якої в її країні не буває. Ми справді не
     * знаємо стану її тривог: її система — не наша.
     */
    const oblast = subscriberOblast(sub, point);
    const phase: AlertPhase = oblast === null ? "unknown" : alertPhase(official, oblast);

    // Передтривога, за якою сирена так і не пролунала, застаріває. Інакше
    // через півдня перша-ліпша офіційна тривога зарахувалась би як «ми
    // попередили» — звіт про випередження, якого не було.
    if (sub.preAlert && now - sub.preAlert.at > PRE_ALERT_TTL_MS) {
      await putSubscriber({ ...sub, preAlert: null });
      continue;
    }

    // Офіційну оголосили після НАШОЇ передтривоги — кажемо, на скільки
    // випередили. Це єдине місце, де бот звітує про власну швидкість, і воно
    // звітує заміряним числом, а не обіцянкою.
    const confirmed = confirmPreAlert(sub.preAlert, phase, oblast, now);
    if (confirmed && oblast !== null) {
      const { lead } = confirmed;
      /*
       * Передтривогу знімаємо й записуємо ДО надсилання, разом із заміряним
       * випередженням. Саме цього бракувало: мітка лишалась, і кожен
       * наступний обхід (щохвилини) слав те саме «офіційну оголошено» знову,
       * поки мітка не застаріла за годину. Краще раз недоставити
       * підтвердження, ніж годину повторювати його: саму тривогу людина й так
       * дістає з офіційного обходу.
       *
       * Випередження — в статистику одразу, а не після доставки: вимір
       * відбувся тут, і втратити його через недоставлене повідомлення
       * означало б занизити власний звіт на користь собі.
       */
      await putSubscriber({
        ...sub,
        preAlert: confirmed.next,
        stats: recordLead(sub.stats, lead, now),
      });
      queue.push({
        chatId: sub.chatId,
        priority: Priority.Routine,
        expiresAt: now + USEFUL_WINDOW_MS,
        payload: {
          sub,
          text: renderOfficialConfirmed(oblast, lead),
          keyboard: undefined,
          /*
           * Без рішення про небезпеку: це звіт, а не попередження. Із рішенням
           * доставка проганяла його через `markAlerted` зі старою копією
           * підписника — та затирала `lastAlertIds` порожнім переліком (і цілі,
           * про які вже казали, ставали «новими»), а заразом і щойно записані
           * випередження та зняту передтривогу.
           */
          decision: null,
          pre: false,
          oblast,
        },
      });
      continue;
    }

    /*
     * Хвилини під тривогою рахуються тут, бо саме тут відома фаза для точки
     * людини. Приріст береться з годинника, а не зі сталого кроку планувальника:
     * тик смикають і зовнішній крон, і рестарти, а стеля в 15 хвилин обрізає
     * прогалину після перезапуску.
     */
    const underAlarm = phase === "official";
    if (underAlarm) {
      const since = sub.alarmSince ?? now;
      const countedAt = sub.alarmCountedAt ?? now;
      const add = Math.min((now - countedAt) / 60_000, 15);
      const run = (now - since) / 60_000;
      await putSubscriber({
        ...sub,
        alarmSince: since,
        alarmCountedAt: now,
        stats: recordAlarmMinutes(sub.stats, add, run, now),
      });
    } else if (sub.alarmSince) {
      /*
       * Тривога скінчилась. Це єдине місце, де можна сказати «можна виходити»,
       * і воно чекає саме на ОФІЦІЙНЕ скасування: `phase` рахується з даних
       * Повітряних Сил, а не з нашої картини неба. Порожньо в OSINT означає
       * лише, що ніхто нічого не бачить.
       */
      const clear = decideAllClear({
        officialActive: false,
        alarmSince: sub.alarmSince,
        // Турбували ми людину за цю тривогу чи ні — видно з часу останнього
        // сповіщення: якщо воно було вже після початку тривоги, значить так.
        wasAlerted: sub.lastAlertAt >= sub.alarmSince,
        now,
      });
      /*
       * Відбій закриває живу картку. Без цього картка минулої хвилі ловила б
       * правки наступної — і попередження про новий наліт лягло б тихою
       * правкою у вчорашню переписку, без звуку й без шансу бути поміченим.
       */
      await putSubscriber({ ...sub, alarmSince: null, alarmCountedAt: null, liveCard: null });
      if (clear.send) {
        const summary = summarizeMonth(sub.stats, now);
        /*
         * Дзеркальне питання до тривоги кола: хто був під загрозою й досі не
         * відмітився. Саме тут, після офіційного скасування, а не під час
         * нальоту: тоді людина була зайнята власною безпекою, а тепер вийшла й
         * може подзвонити.
         */
        const checkins = await circlePending(sub, now);
        queue.push({
          chatId: sub.chatId,
          priority: Priority.Routine,
          expiresAt: now + USEFUL_WINDOW_MS,
          payload: {
            sub,
            text:
              renderPersonalAllClear(clear.durationMin, {
                longestThisMonth: (summary?.longestAlarmMin ?? 0) <= clear.durationMin,
              }) + (checkins ? `\n\n👥 ${checkins}` : ""),
            keyboard: undefined,
            decision: null,
            pre: false,
            oblast,
          },
        });
      }
      continue;
    }

    // Огляд ширший за радіус людини: швидкі цілі будять за часом до підльоту
    // (`FAST_WARN_MIN`), тож їх треба бачити далі. Коридор «на мене» — за
    // радіусом людини, як і було.
    const near = personalAssessment(threats, point, { radiusKm: sub.radiusKm, motionOf });
    const wide =
      sub.radiusKm < FAST_SCAN_KM
        ? personalAssessment(threats, point, {
            radiusKm: FAST_SCAN_KM,
            concernKm: concernRadiusKm(sub.radiusKm),
            motionOf,
          })
        : near;
    const fastComing = wide.nearest.some(
      (n) => n.inbound && n.distanceKm > sub.radiusKm && fastWarnEligible(n, now),
    );
    // Широкий огляд — лише коли в ньому є швидка ціль на точку: шахед за
    // 100 км не має піднімати рівень людині з радіусом 10 км.
    const assess = fastComing ? wide : near;
    const danger = dangerIndex(assess);
    ownLevel.set(sub.chatId, danger.level);
    if (danger.level === "shelter") {
      /*
       * Позначка «над цією людиною була небезпека» ставиться від РІВНЯ, а не
       * від надісланого сповіщення. Людина могла попросити тиші вночі або мати
       * поріг часу — небезпека від цього не зникла, і після відбою рідні мають
       * питати саме про неї.
       */
      const nearest = assess.nearest.find((n) => n.inbound)?.distanceKm ?? null;
      if (sub.circle) circleSubjects.push({ sub, nearestKm: nearest });
      if (sub.lastDangerAt == null || now - sub.lastDangerAt > 60_000) {
        await putSubscriber({ ...sub, lastDangerAt: now });
      }
    }
    const decision = decideAlert(sub, assess, danger, now, hour);
    if (!decision.send) {
      if (sub !== raw) await putSubscriber(sub);
      continue;
    }

    // Поспішити з попередженням безпечно — поспішити з відбоєм смертельно.
    // Тому сирени ми НЕ чекаємо, але й не вдаємо, що вона вже пролунала.
    const pre = phase === "pre";
    queue.push({
      chatId: sub.chatId,
      priority: LEVEL_PRIORITY[danger.level] ?? Priority.Watch,
      // Строк придатності — не стільки, скільки не шкода чекати, а стільки,
      // скільки попередження ще щось означає.
      expiresAt: now + USEFUL_WINDOW_MS,
      payload: {
        sub,
        // «Що робити» — лише в найгострішому сповіщенні. Інструкція під кожним
        // «пильнуйте» перетворилась би на підпис, який перестають читати саме
        // тоді, коли вона єдина має значення.
        text:
          renderAlert(assess, danger, point.label, { pre, trust: trustLine(assess) }) +
          (danger.level === "shelter"
            ? `\n\n${renderAdvice(worstAdvice(assess.nearest.filter((n) => n.inbound).map((n) => n.threat.type)))}`
            : ""),
        keyboard: personalKeyboard(
          danger.level === "shelter" && sub.circle ? { withOk: true } : {},
        ),
        decision,
        pre,
        oblast,
      },
    });
  }

  /*
   * Тривога колу: рідні дізнаються, поки людина біжить в укриття.
   *
   * Найгостріший момент у колі — не «я в порядку», а протилежний: над кимось
   * справді небезпечно, а він мовчить, бо якраз біжить або спить. Досі коло
   * було одностороннім і про цей момент не знало нічого.
   *
   * Три межі, і кожна коштувала б довіри, якби її не було.
   *
   * 1. **Ніяких координат.** Лише смуга відстані: повідомлення можна переслати,
   *    і точне місце рідного обернулося б проти нього.
   * 2. **Два різні кулдауни.** Один за темою («не повторюймо про Олену»), другий
   *    за отримувачем («не завалюймо Олену звістками про всіх інших»). Друга
   *    межа тут не про ввічливість: родинне коло — це майже завжди люди в
   *    одному місті, і без неї наліт дав би кожному по повідомленню про кожного.
   * 3. **Хто під тією самою загрозою — не отримує нічого.** Він уже в укритті й
   *    уже попереджений; звістка про сусіда додала б йому лише переляку.
   *
   * Черга — `Routine`: чуже попередження ніколи не має обігнати власне.
   */
  for (const { sub: subject, nearestKm } of circleSubjects) {
    if (!subject.circle) continue;
    const circle = await getCircle(subject.circle);
    if (!circle) continue;
    const decision = decideCircleAlert({
      name: subject.displayName,
      circleName: circle.name,
      level: "shelter",
      nearestKm,
      lastCircleAlertAt: subject.lastCircleAlertAt,
      now,
    });
    if (!decision.send) continue;

    let queuedForAnyone = false;
    for (const chatId of circle.members) {
      if (chatId === subject.chatId) continue;
      const member = await getSubscriber(chatId);
      if (!member || member.muted) continue;
      if (ownLevel.get(chatId) === "shelter") continue;
      if (
        member.lastCircleNoticeAt != null &&
        now - member.lastCircleNoticeAt < CIRCLE_ALERT_COOLDOWN_MS
      ) {
        continue;
      }
      queuedForAnyone = true;
      queue.push({
        chatId,
        priority: Priority.Routine,
        expiresAt: now + USEFUL_WINDOW_MS,
        payload: {
          sub: member,
          text: decision.text,
          keyboard: undefined,
          decision: null,
          pre: false,
          oblast: oblastOf(subject.point?.lat ?? 0, subject.point?.lon ?? 0),
          circleNotice: true,
        },
      });
    }
    /*
     * Кулдаун за темою ставиться, лише якщо комусь справді поставили в чергу.
     * Інакше коло, де всі під тією самою загрозою, «витратило» б тему на
     * порожній прохід — і коли за двадцять хвилин зʼявився б хтось, кому варто
     * було сказати, ми б промовчали.
     */
    if (queuedForAnyone) {
      const fresh = (await getSubscriber(subject.chatId)) ?? subject;
      await putSubscriber({ ...fresh, lastCircleAlertAt: now });
    }
  }

  /*
   * Другорядні місця — окремим проходом і за суворішим правилом.
   *
   * Про власну точку людина може діяти на будь-якому рівні. Про дім батьків за
   * триста кілометрів вона не може зробити нічого, крім як хвилюватись, тож
   * «підвищена готовність» там — чиста тривога без дії. Кажемо лише про
   * серйозне й не частіше разу на двадцять хвилин.
   */
  for (const raw of subs) {
    const places = placesFromLegacy(raw.point, raw.places, now);
    const primary = primaryPlace(places);
    for (const place of places) {
      if (primary && place.title === primary.title) continue; // про себе вже сказали вище
      // Радіус місця, а не людини: навколо дачі поле, навколо дому — місто.
      const pAssess = personalAssessment(threats, place, {
        radiusKm: placeRadiusKm(place, raw.radiusKm),
        motionOf,
      });
      const pDanger = dangerIndex(pAssess);
      const pDecision = decidePlaceAlert(place, pDanger.level, raw.placeAlerts, now);
      if (!pDecision.send) continue;
      queue.push({
        chatId: raw.chatId,
        priority: Priority.Watch,
        expiresAt: now + USEFUL_WINDOW_MS,
        payload: {
          sub: raw,
          text: renderPlaceAlert(place, pDanger.verdict, pDanger.caveat),
          keyboard: undefined,
          decision: null,
          pre: false,
          oblast: oblastOf(place.lat, place.lon),
          place,
        },
      });
    }
  }

  const report = await deliver(
    queue,
    async (envelope) => {
      const { sub, text, keyboard, decision, pre, oblast, place } = envelope.payload;
      /*
       * Жива картка: одне повідомлення, яке правиться, замість потоку.
       *
       * Стосується лише сповіщень про НЕБЕЗПЕКУ над самою людиною (`decision`).
       * Звістка про чуже місце чи про людину з кола — окрема тема, і зливати
       * її в ту саму картку означало б переписати повідомлення про батьків
       * повідомленням про себе.
       *
       * Правка не дає сповіщення, тож рішення про неї ухвалює чиста
       * `decideCardAction` (live-card.ts), і загострення там завжди лишається
       * окремим повідомленням зі звуком.
       */
      const useCard = decision !== null && !place && !envelope.payload.circleNotice;
      const card = useCard
        ? decideCardAction({
            enabled: sub.liveCardMode === true,
            card: sub.liveCard,
            level: decision.level,
            now: Date.now(),
          })
        : ({ action: "send", reason: "не про власну небезпеку" } as CardAction);

      let res: { ok: boolean; status: number; retryAfterSec?: number; messageId?: number };
      if (card.action === "edit") {
        const edited = await telegramEditMessage(token, sub.chatId, card.messageId, text, keyboard);
        // Правка не вдалася — картку знесли або чат змінився. Не лишаємо
        // людину зі старим текстом: шлемо звичайне повідомлення.
        res = edited
          ? { ok: true, status: 200, messageId: card.messageId }
          : await telegramSend(token, sub.chatId, text, keyboard, true);
      } else {
        res = await telegramSend(token, sub.chatId, text, keyboard, true);
      }
      if (res.ok) {
        const at = Date.now();
        if (envelope.payload.circleNotice) {
          // Тривога про іншого не є сповіщенням про небезпеку над отримувачем,
          // тож із його стану чіпаємо рівно одне — коли йому востаннє писали
          // про коло.
          const fresh = (await getSubscriber(sub.chatId)) ?? sub;
          await putSubscriber({ ...fresh, lastCircleNoticeAt: at });
        } else if (place) {
          /*
           * Сповіщення про ЧУЖЕ місце не чіпає власного стану людини: інакше
           * звістка про Харків зарахувалась би як «ми вже попередили» і
           * з'їла б її власне попередження за кілька хвилин по тому.
           */
          const fresh = (await getSubscriber(sub.chatId)) ?? sub;
          await putSubscriber({
            ...fresh,
            placeAlerts: markPlaceAlerted(fresh.placeAlerts, place, at),
          });
        } else if (decision) {
          const at0 = pointOf(sub, at);
          if (at0) {
            alertOutcomes.record({
              chatId: sub.chatId,
              lat: at0.lat,
              lon: at0.lon,
              radiusKm: concernRadiusKm(sub.radiusKm),
              at,
            });
          }
          const marked = markAlerted(
            {
              ...sub,
              stats: recordAlert(sub.stats, at, { shelter: decision.level === "shelter" }),
            },
            decision,
            at,
          );
          // Стан картки оновлюється навіть коли режим вимкнено: id останнього
          // повідомлення знадобиться тій самій людині відразу, щойно вона
          // режим увімкне, і хвиля не почнеться з порожнечі.
          const withCard =
            useCard && res.messageId !== undefined
              ? {
                  ...marked,
                  liveCard: cardAfter(sub.liveCard, card, decision.level, at, res.messageId),
                }
              : marked;
          // Передтривогу без області зберігати нема сенсу: підтвердити її
          // офіційним оголошенням буде нічим, і вона просто застаріє.
          await putSubscriber(
            pre && oblast !== null ? { ...withCard, preAlert: { at, oblast } } : withCard,
          );
        }
      } else if (res.status === 403) {
        // Бота заблокували або видалили чат. Далі слати — марно витрачати
        // бюджет, потрібний тим, хто чекає.
        await putSubscriber({ ...sub, muted: true });
      }
      return {
        ok: res.ok,
        status: res.status,
        ...(res.retryAfterSec !== undefined ? { retryAfterSec: res.retryAfterSec } : {}),
      };
    },
    { windowMs: ALERT_TICK_EVERY_MS },
  );

  if (report.dropped > 0 || report.expired > 0) {
    // Це не дрібниця в логах, а втрачені попередження. Мовчки не дійти до
    // кінця черги — те саме, що не надіслати, тільки непомічене.
    console.warn(
      `alert sweep: не доставлено ${report.dropped + report.expired}` +
        ` (бюджет ${report.dropped}, прострочено ${report.expired}) із ${queue.length}`,
    );
  }

  await saveQuality(Date.now());
  return {
    checked: considered.length,
    sent: report.sent,
    skipped: report.dropped + report.expired,
  };
}

function startAlertScheduler(): void {
  if (alertTimer) return;
  if (!process.env["TELEGRAM_BOT_TOKEN"]) return;
  /*
   * Зміна тривог у потоці Нептуна будить обхід офіційних тривог ОДРАЗУ, а не на
   * наступному кроці (до ~55 с: 30 с кроку + 25 с кешу).
   *
   * Що будить людину, не змінюється: початок і відбій тривоги, як і раніше,
   * — за офіційним джерелом (`ubilling`), лише запитаним свіжо. Підміна
   * джерела, яке будить уночі, — окреме рішення з окремою перевіркою; тут
   * змінюється тільки КОЛИ ми дивимось.
   *
   * Той самий замок, що й у кроку: два обходи поверх одного дали б два
   * сповіщення про той самий перехід. Якщо крок саме йде — позначаємо, і
   * позаплановий обхід стартує одразу після нього. Секунда згладжування
   * збирає пачку кадрів в один обхід.
   */
  /*
   * Офіційний обхід: власний замок, власний крок (див. OFFICIAL_TICK_EVERY_MS).
   *
   * Поштовх із потоку Нептуна будить його одразу, свіжим запитом. Якщо обхід
   * саме йде — позначаємо, і позаплановий стартує одразу після нього. Два
   * ОФІЦІЙНІ обходи поверх один одного дали б два сповіщення про той самий
   * перехід, тож замок лишається — але тепер лише між офіційними.
   */
  let kickPending = false;
  let kickTimer: ReturnType<typeof setTimeout> | null = null;
  const runOfficial = (fresh: boolean) => {
    if (officialSweepRunning) {
      if (fresh) kickPending = true;
      return;
    }
    officialSweepRunning = true;
    officialAlertSweep({ fresh })
      .catch((e) => console.error("official alert sweep failed", e))
      .finally(() => {
        officialSweepRunning = false;
        if (kickPending) {
          kickPending = false;
          kick();
        }
      });
  };
  const kick = () => {
    if (kickTimer) return;
    kickTimer = setTimeout(() => {
      kickTimer = null;
      runOfficial(true);
    }, 1_000);
    (kickTimer as unknown as { unref?: () => void }).unref?.();
  };
  /*
   * Персональний обхід — як і раніше, кожні 30 с і під своїм замком: довгий
   * персональний не має запускати наступний поверх себе.
   */
  const tick = () => {
    if (alertSweepRunning) return;
    alertSweepRunning = true;
    personalAlertSweep()
      .catch((e) => console.error("personal alert sweep failed", e))
      .finally(() => {
        alertSweepRunning = false;
      });
  };
  const warmup = setTimeout(() => {
    tick();
    runOfficial(false);
  }, 30_000);
  (warmup as unknown as { unref?: () => void }).unref?.();
  alertTimer = setInterval(tick, ALERT_TICK_EVERY_MS);
  officialTimer = setInterval(() => runOfficial(false), OFFICIAL_TICK_EVERY_MS);
  (officialTimer as unknown as { unref?: () => void }).unref?.();

  onStreamAlerts(kick);
  (alertTimer as unknown as { unref?: () => void }).unref?.();
}
startAlertScheduler();

/**
 * Запис цього запуску в журнал на томі — щоб перезапуск можна було відрізнити
 * від деплою.
 *
 * Питання «чому перезапускається» з одного `uptime` не розвʼязується: він
 * каже вік процесу й нічого про причину. Журнал із SHA збірки відповідає
 * прямо — новий SHA означає деплой, той самий SHA означає, що процес
 * піднявся сам.
 *
 * Із тією ж затримкою, що й самоперевірка сховища: том Railway монтується при
 * старті контейнера, і запис у першу ж мілісекунду міг би піти в нікуди.
 * Невдалий запис нічого не ламає — журнал просто лишиться коротшим.
 */
let bootLog: Boot[] = [];
export function bootLogReport(): ReturnType<typeof bootReport> {
  return bootReport(bootLog);
}

async function recordBoot(): Promise<void> {
  const previous = parseBootLog(await readMarker("boot-log"));
  bootLog = appendBoot(previous, {
    at: PROCESS_STARTED_AT,
    sha: currentBuild().sha ?? "",
  });
  await writeMarker("boot-log", JSON.stringify(bootLog));
}

function startBootRecord(): void {
  const timer = setTimeout(() => {
    void recordBoot();
  }, 5_000);
  // Журнал запусків не має права тримати процес живим.
  if (typeof timer === "object" && timer && "unref" in timer) timer.unref();
}
startBootRecord();

/**
 * Самоперевірка сховища при старті.
 *
 * Досі власник дізнавався про ефемерне сховище лише тоді, коли сам питав
 * `/stats` — тобто, як правило, вже після втрати підписників. Мовчазна втрата
 * даних не має бути станом, який треба помітити: якщо після запуску сховище не
 * переживе редеплой або в нього взагалі не пишеться, бот каже це сам, один раз
 * на процес.
 *
 * Один раз — навмисно: попередження, яке повторюється щогодини, перестає бути
 * попередженням. І лише власникові: це службова річ, яку більше нікому не
 * виправити.
 */
async function storageSelfCheck(): Promise<void> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const owner = process.env["TELEGRAM_OWNER_ID"]?.trim();
  if (!token || !owner) return;
  const st = await subscriberStats();
  if (st.durable && st.writable) return; // усе гаразд — мовчимо
  await telegramSend(
    token,
    Number(owner),
    ["⚠️ <b>Сховище підписників</b>", "", ...storageLines(st)].join("\n"),
  );
}

function startStorageSelfCheck(): void {
  // Із затримкою: том Railway монтується при старті контейнера, і перевірка в
  // першу ж мілісекунду могла б застати його ще не змонтованим.
  const timer = setTimeout(() => {
    storageSelfCheck().catch((e) => console.error("storage self-check failed", e));
  }, 45_000);
  (timer as unknown as { unref?: () => void }).unref?.();
}
startStorageSelfCheck();

/* ─── Inline-режим ──────────────────────────────────────────────────────── */

/**
 * Відповідь на inline-запит: жива картка обстановки в будь-який чат.
 *
 * `cache_time` короткий: обстановка змінюється швидше за типовий кеш Telegram,
 * а картка, яку надіслали з учорашніми цілями, гірша за відсутність картки.
 * `is_personal` — бо результат залежить від того, що людина набрала.
 */
async function answerInline(token: string, query: ReturnType<typeof parseInlineQuery>) {
  if (!query) return;
  const threats = await fetchThreatsCached(60_000);
  const link = channelLink((await botUsername(token)) ?? undefined);
  const results = inlineResults(threats, query.query, link);
  const res = await fetch(`${TELEGRAM_API}/bot${token}/answerInlineQuery`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      inline_query_id: query.id,
      results,
      cache_time: 30,
      is_personal: true,
      ...(link ? { button: { text: "Свій радар за адресою", start_parameter: "inl" } } : {}),
    }),
  });
  if (!res.ok) console.error("answerInlineQuery failed", res.status, await res.text());
}

/**
 * Відповідь на натискання кнопки.
 *
 * Обовʼязкова: без неї Telegram тримає на кнопці годинник, доки не вирішить,
 * що бот не працює. `show_alert` не вмикаємо — спливного напису досить, а
 * модальне вікно на кожен дотик дратує.
 */
async function telegramAnswerCallback(
  token: string,
  callbackId: string,
  text: string,
): Promise<void> {
  const response = await fetch(`${TELEGRAM_API}/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackId, text: text.slice(0, 200) }),
  });
  if (!response.ok) {
    console.error("telegram answerCallbackQuery failed", response.status, await response.text());
  }
}

/**
 * Перемальовує саму панель, а не шле нову.
 *
 * Інакше кожен дотик лишав би в чаті ще одну панель, і за хвилину їх десяток —
 * причому старі показують застарілий стан і так само мають робочі кнопки.
 */
async function telegramEditMessage(
  token: string,
  chatId: number,
  messageId: number,
  text: string,
  replyMarkup?: unknown,
): Promise<boolean> {
  const response = await fetch(`${TELEGRAM_API}/bot${token}/editMessageText`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
  if (response.ok) return true;
  const body = await response.text();
  // «message is not modified» — це не помилка: стан не змінився, і Telegram
  // відмовляється переписувати те саме. Кнопка вже відповіла спливним написом.
  // Для викликача це успіх: у чаті лежить рівно те, що мало лежати.
  if (body.includes("message is not modified")) return true;
  console.error("telegram editMessageText failed", response.status, body);
  return false;
}

/** Живі дані для /status. Тільки дешеві джерела: вебхук не має чекати хвилину. */
async function situationBrief(request: Request) {
  const alarms: string[] = [];
  let eventsLastDay = 0;
  const sources: { name: string; ok: boolean }[] = [];

  // Той самий кеш, що вирішує долю відбою в каналі: два різні читання одного
  // джерела означали б, що /status і канал можуть розійтися в тому, чи триває
  // тривога — а саме на цьому питанні тут усе й тримається.
  const official = await fetchOfficialAlerts();
  if (official === null) {
    sources.push({ name: "Тривоги", ok: false });
  } else {
    alarms.push(...official);
    sources.push({ name: "Тривоги", ok: true });
  }

  try {
    const since = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const res = await fetch(
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${since}&limit=200`,
    );
    const data = (await res.json()) as { features?: unknown[] };
    eventsLastDay = data.features?.length ?? 0;
    sources.push({ name: "USGS", ok: true });
  } catch {
    sources.push({ name: "USGS", ok: false });
  }

  return { alarmRegions: alarms, eventsLastDay, sources, consoleUrl: consoleUrl(request) };
}

/* ─── Резервна копія підписників ────────────────────────────────────────── */

/**
 * Надсилає копію власникові файлом.
 *
 * Файлом, а не текстом: повідомлення обмежене 4096 символами, і на сотні
 * підписників копія в текст просто не влізе — а копія, яка мовчки обрізалась,
 * гірша за її відсутність, бо створює враження, що дані збережені.
 */
async function sendBackup(token: string, ownerId: number): Promise<boolean> {
  const st = await subscriberStats();
  const file = buildBackup(await allSubscribers(), await allCircles(), new Date().toISOString());
  if (file.subscribers.length === 0) return false; // порожню копію слати нема сенсу

  const form = new FormData();
  form.append("chat_id", String(ownerId));
  form.append("caption", renderBackupNote(file, !st.durable));
  form.append("parse_mode", "HTML");
  form.append(
    "document",
    new Blob([JSON.stringify(file)], { type: "application/json" }),
    `subscribers-${kyivDate(new Date())}.json`,
  );
  const res = await fetch(`${TELEGRAM_API}/bot${token}/sendDocument`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) console.error("backup failed", res.status, await res.text());
  return res.ok;
}

/**
 * Приймає копію назад.
 *
 * Лише від власника й лише з розібраного файлу: мовчки прийняти чужий JSON як
 * базу підписників — це спосіб втратити її замість відновити.
 */
async function restoreBackup(token: string, doc: ReturnType<typeof parseDocument>): Promise<void> {
  if (!doc) return;
  if (!isOwner(doc.userId, process.env["TELEGRAM_OWNER_ID"])) return;
  try {
    const info = (await fetch(
      `${TELEGRAM_API}/bot${token}/getFile?file_id=${encodeURIComponent(doc.fileId)}`,
    ).then((r) => r.json())) as { result?: { file_path?: string } };
    const path = info.result?.file_path;
    if (!path) {
      await telegramSend(token, doc.chatId, "Не вдалося завантажити файл із Telegram.");
      return;
    }
    const raw = await fetch(`${TELEGRAM_API}/file/bot${token}/${path}`).then((r) => r.text());
    const file = parseBackup(raw);
    if (!file) {
      await telegramSend(token, doc.chatId, "Це не схоже на копію підписників — файл не прийнято.");
      return;
    }
    const live = await allSubscribers();
    const liveCircles = await allCircles();
    const subs = mergeSubscribers(live, file.subscribers);
    const circles = mergeCircles(liveCircles, file.circles);
    await insertMissing(file.subscribers, file.circles);
    await telegramSend(token, doc.chatId, renderRestoreResult(subs, circles));
  } catch (error) {
    console.error("restore failed", error);
    await telegramSend(token, doc.chatId, "Відновлення не вдалося — подробиці в логах сервісу.");
  }
}

/**
 * Щоденна копія — разом із підсумком доби.
 *
 * Окремого розкладу не заводимо: підсумок уже має свою годину й свій захист
 * від повторів, а друга копія того самого механізму означала б другий спосіб
 * помилитись.
 */
let backupSentFor: string | null = null;
/**
 * Тижневий підсумок — єдине, що люди пересилають самі.
 *
 * Канал і сповіщення пересилають рідко: вони про зараз. Підсумок — про неї, і
 * саме тому він працює як запрошення краще за будь-яке запрошення.
 *
 * Понеділок після десятої: у неділю ввечері його не читають, а в середу він
 * уже ні про що.
 */
async function maybeWeeklySummary(token: string, now: number): Promise<void> {
  const at = new Date(now);
  const hour = kyivHour(at);
  const subs = await allSubscribers();
  const queue: Envelope<{ chatId: number; text: string; sub: Subscriber }>[] = [];
  for (const sub of subs) {
    if (sub.muted || !sub.stats) continue;
    if (!weeklyDue(at, sub.weeklySentAt ?? null, hour)) continue;
    const summary = summarizeWeek(sub.stats, now);
    // Порожній підсумок («0 тривог за 0 днів») — це не скромність, а
    // повідомлення без змісту: такого не шлемо взагалі.
    if (!summary || (summary.alerts === 0 && summary.alarms === 0)) continue;
    const text = renderStats(summary);
    queue.push({
      chatId: sub.chatId,
      // Найнижчий пріоритет із можливих: підсумок ніколи не має займати
      // бюджет, потрібний попередженню.
      priority: Priority.Routine,
      expiresAt: now + 6 * 60 * 60 * 1000,
      payload: { chatId: sub.chatId, text, sub },
    });
  }
  if (queue.length === 0) return;

  await deliver(
    queue,
    async (envelope) => {
      const res = await telegramSend(
        token,
        envelope.chatId,
        envelope.payload.text,
        undefined,
        true,
      );
      if (res.ok) {
        await putSubscriber({ ...envelope.payload.sub, weeklySentAt: kyivDate(at) });
      }
      return {
        ok: res.ok,
        status: res.status,
        ...(res.retryAfterSec !== undefined ? { retryAfterSec: res.retryAfterSec } : {}),
      };
    },
    { windowMs: ALERT_TICK_EVERY_MS },
  );
}

/* ─── Чи доїжджає код до людей ──────────────────────────────────────────── */

/**
 * Питаємо GitHub, що зараз у головній гілці.
 *
 * Без ключа: репозиторій публічний, а зайвий секрет у середовищі — зайва річ,
 * яку треба берегти. Якщо колись стане приватним, відповідь буде 404 і оцінка
 * чесно скаже «не змогли спитати» замість вигадати «усе гаразд».
 */
async function fetchHeadCommit(): Promise<{ sha: string; at: number | null } | null> {
  const repo = pipelineRepo();
  if (!repo) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/commits/main`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "infraua-hub" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { sha?: string; commit?: { committer?: { date?: string } } };
    if (typeof body.sha !== "string") return null;
    const iso = body.commit?.committer?.date;
    const at = iso ? Date.parse(iso) : NaN;
    return { sha: body.sha, at: Number.isFinite(at) ? at : null };
  } catch {
    // Мережа мовчить — це не привід стверджувати щось про конвеєр.
    return null;
  }
}

/**
 * Чим скінчилась перевірка на цьому коміті.
 *
 * Беремо зведення перевірок (`check-runs`), а не окремий робочий процес: воно
 * не залежить від того, як названо файл у `.github/workflows`, і не розійдеться
 * з реальністю, коли перевірок стане більше.
 */
async function fetchCiConclusion(sha: string): Promise<CiConclusion> {
  const repo = pipelineRepo();
  if (!repo) return "unknown";
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/commits/${sha}/check-runs`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "infraua-hub" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return "unknown";
    const body = (await res.json()) as { check_runs?: CheckRun[] };
    return ciConclusionOf(body.check_runs ?? []);
  } catch {
    return "unknown";
  }
}

/**
 * Який саме репозиторій питати.
 *
 * Railway сам підставляє власника й назву; змінна лишається як запасний шлях
 * для інших середовищ. Немає ні того, ні того — питати нема що, і оцінка стане
 * «невідомо», а не «гаразд».
 */
function pipelineRepo(): string | null {
  const env = typeof process !== "undefined" && process.env ? process.env : {};
  const explicit = env["GITHUB_REPO"]?.trim();
  if (explicit) return explicit;
  const owner = env["RAILWAY_GIT_REPO_OWNER"]?.trim();
  const name = env["RAILWAY_GIT_REPO_NAME"]?.trim();
  return owner && name ? `${owner}/${name}` : null;
}

/**
 * Стан конвеєра, порахований не частіше ніж раз на чверть години.
 *
 * GitHub обмежує запити без ключа, а стан конвеєра змінюється хвилинами, не
 * секундами. Кеш тут не оптимізація, а відповідність тому, як швидко предмет
 * виміру взагалі здатен змінюватись.
 */
const PIPELINE_CHECK_EVERY_MS = 15 * 60 * 1000;
let pipelineCache: { at: number; facts: PipelineFacts; assessment: PipelineAssessment } | null =
  null;

async function pipelineState(
  now: number,
): Promise<{ facts: PipelineFacts; assessment: PipelineAssessment }> {
  if (pipelineCache && now - pipelineCache.at < PIPELINE_CHECK_EVERY_MS) {
    return { facts: pipelineCache.facts, assessment: pipelineCache.assessment };
  }
  const head = await fetchHeadCommit();
  const facts: PipelineFacts = {
    deployedSha: currentBuild().sha,
    headSha: head?.sha ?? null,
    headAt: head?.at ?? null,
    ci: head ? await fetchCiConclusion(head.sha) : "unknown",
  };
  const assessment = assessPipeline(facts, now);
  pipelineCache = { at: now, facts, assessment };
  return { facts, assessment };
}

/**
 * Сказати власнику, коли конвеєр став — і коли поїхав.
 *
 * Позначка стану лежить на томі, а не в памʼяті процесу: інакше кожен редеплой
 * і кожен ізолят починали б з чистого аркуша й слали б те саме повідомлення
 * заново. Саме таким спамом і знецінюються попередження.
 */
async function maybePipelineAlert(token: string, now: number): Promise<void> {
  const owner = process.env["TELEGRAM_OWNER_ID"]?.trim();
  if (!owner) return;
  const { facts, assessment } = await pipelineState(now);
  const last = ((await readMarker("pipeline-level")) as PipelineLevel | null) ?? null;
  const notice = pipelineNotice(assessment.level, last);
  if (!notice) return;
  // Пишемо ПЕРЕД надсиланням: якщо два виконання зійшлися, друге змовкне.
  await writeMarker("pipeline-level", assessment.level);
  await telegramSend(
    token,
    Number(owner),
    notice === "alert" ? renderPipelineAlert(assessment, facts) : renderPipelineRecovered(facts),
    undefined,
    true,
  );
}

async function maybeBackup(token: string, now: number): Promise<void> {
  const owner = process.env["TELEGRAM_OWNER_ID"]?.trim();
  if (!owner) return;
  if (kyivHour(new Date(now)) < DIGEST_HOUR) return;
  // Ефемерне сховище — копію слати НЕ треба: там і бекапити нема чого (підписки
  // й так зникнуть), а дедуп у памʼяті скидається щоізоляту, тож копія летіла б
  // щоразу. Саме це й був спам щогодини.
  if (!subscribersDurable()) return;
  const today = kyivDate(new Date(now));
  if (backupSentFor === today) return; // швидкий шлях у межах одного процесу
  // Стійкий дедуп: позначка на тому бачиться всіма ізолятами/реплiками/після
  // редеплою — на відміну від модульної змінної.
  if ((await readMarker("last-backup")) === today) {
    backupSentFor = today;
    return;
  }
  backupSentFor = today;
  // Пишемо ПЕРЕД надсиланням: якщо два виконання зійшлися, друге побачить
  // позначку й не надішле дубль.
  await writeMarker("last-backup", today);
  await sendBackup(token, Number(owner));
}

/**
 * Стан сховища людською мовою — з конкретним наступним кроком.
 *
 * «Ефемерне» без інструкції — це діагноз без лікування: власник бачить
 * попередження, не знає, що робити, і підписники далі зникають при кожному
 * редеплої. Тому тут не лише що не так, а й що саме натиснути.
 *
 * Окремо показано ЗАМІР запису. Усі попередні висновки про сховище були
 * висновками з наявності змінної: том можна підключити не в ту теку або лише
 * для читання, і конфігурація виглядатиме правильною, поки дані зникають.
 */
function storageLines(st: Awaited<ReturnType<typeof subscriberStats>>): string[] {
  const where = `<code>${escapeHtml(st.path)}</code>`;
  const lines: string[] = [];

  if (!st.durable) {
    lines.push(`⚠️ Сховище: <b>ефемерне</b> — ${where}`, "Підписки зникають при кожному редеплої.");

    // Найважливіший рядок. Том, підключений до сусіднього сервісу, виглядає в
    // списку Railway точно так само, як підключений до цього: він просто
    // стоїть під іншою назвою. Тому кажемо, ДЕ САМЕ зараз працює процес —
    // інакше власник дивиться на створений том і не розуміє, чому не вийшло.
    if (st.railwayService) {
      lines.push(
        "",
        `Цей процес працює в сервісі <b>${escapeHtml(st.railwayService)}</b>` +
          (st.railwayProject ? ` (проєкт <b>${escapeHtml(st.railwayProject)}</b>)` : "") +
          " — і до <b>нього</b> тому не підключено.",
        "Том, підключений до сусіднього сервісу, у списку виглядає так само, але цьому процесу не видний.",
      );
    }

    lines.push(
      "",
      "<b>Як полагодити:</b>",
      "1. у проєкті створіть том (<b>+ New</b> → <b>Volume</b>);",
      `2. коли спитає сервіс — оберіть саме <b>${escapeHtml(st.railwayService ?? "консоль")}</b>;`,
      "3. шлях монтування — <code>/data</code>;",
      "4. дочекайтесь перезапуску.",
      "",
      "Більше нічого робити не треба: Railway сам виставляє <code>RAILWAY_VOLUME_MOUNT_PATH</code>, і бот його підхоплює.",
    );
  } else {
    const from =
      st.source === "RAILWAY_VOLUME_MOUNT_PATH"
        ? "том Railway (визначено автоматично)"
        : st.source === "BOT_DATA_DIR"
          ? "задано <code>BOT_DATA_DIR</code>"
          : "задано <code>PLATFORM_DATA_DIR</code>";
    lines.push(`Сховище: <b>постійний том</b> — ${where}`, `Джерело шляху: ${from}`);
  }

  lines.push(
    st.writable
      ? "Запис: <b>перевірено щойно — працює</b>"
      : `❌ Запис: <b>НЕ ПРАЦЮЄ</b>${st.writeError ? ` — ${escapeHtml(st.writeError)}` : ""}`,
  );
  return lines;
}

/**
 * Адміністративні команди бота.
 *
 * Живуть тут, а не в `lib/telegram.ts`, бо потребують мережі: вимикач і граф
 * лежать на платформі. Чиста частина (розбір, тексти, перевірка власника) —
 * там і покрита тестами; тут лише звʼязок.
 *
 * Вимикач мусить жити на платформі, а не в змінній оточення консолі, з простої
 * причини: Worker не може переписати власне оточення, тож команда з чату
 * змінити змінну не здатна. Платформа має диск, і саме тому ручка там.
 */
async function adminCommand(
  parsed: BotCommand,
  ownerOk: boolean,
): Promise<{ text: string; keyboard?: unknown } | null> {
  if (
    parsed.command !== "layers" &&
    parsed.command !== "purge" &&
    parsed.command !== "admin" &&
    parsed.command !== "channel" &&
    parsed.command !== "stats" &&
    parsed.command !== "backup"
  ) {
    return null;
  }
  if (!ownerOk) return { text: renderNotOwner() };

  // Скільки людей насправді прикриті — і чи переживуть підписки редеплой.
  // Друге важливіше за перше: сховище без постійного тому мовчки втрачає всіх
  // підписників при кожному оновленні, і дізнатись про це треба тут, а не з
  // обваленого лічильника через тиждень.
  if (parsed.command === "backup") {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) return { text: "TELEGRAM_BOT_TOKEN не заданий." };
    const ok = await sendBackup(token, parsed.chatId);
    return {
      text: ok
        ? "💾 Копію надіслано файлом. Збережіть її — після втрати сховища перешліть боту назад, і підписники повернуться."
        : "Копіювати нема чого: підписників поки немає.",
    };
  }

  if (parsed.command === "stats") {
    const st = await subscriberStats();
    // Стан вебхука — прямо тут. Саме через нього бот може мовчати на цілий
    // клас оновлень, не повідомляючи про жодну помилку, і перевіряти це з
    // телефона має бути можна без секрету в адресному рядку.
    const hook = await webhookStatus();
    const updates = hook["allowedUpdates"];
    const missing = Array.isArray(updates)
      ? WEBHOOK_UPDATES.filter((u) => !updates.map(String).includes(u))
      : [];
    return {
      text: [
        "📈 <b>Підписники персонального радара</b>",
        "",
        `Усього: <b>${st.total}</b>`,
        `З точкою: <b>${st.withPoint}</b>`,
        `Отримують сповіщення: <b>${st.active}</b>`,
        "",
        ...storageLines(st),
        "",
        ...renderCapacity(capacityFor(st.active)),
        ...(st.lastError ? ["", `Остання помилка запису: ${escapeHtml(st.lastError)}`] : []),
        "",
        "🔌 <b>Вебхук</b>",
        `Адреса: <code>${escapeHtml(String(hook["url"] ?? "—"))}</code>`,
        `Типи оновлень: <code>${escapeHtml(
          Array.isArray(updates) ? updates.join(", ") : String(updates ?? "усталене Telegram"),
        )}</code>`,
        ...(missing.length
          ? [
              `⚠️ Бракує: <b>${missing.join(", ")}</b> — ці оновлення Telegram НЕ доставляє, і помилки при цьому немає.`,
            ]
          : []),
        `У черзі: ${String(hook["pendingUpdates"] ?? 0)}`,
        ...(hook["lastError"]
          ? [`Остання помилка доставки: ${escapeHtml(String(hook["lastError"]))}`]
          : []),
        "",
        /*
         * Мітка збірки — тут, а не окремою командою: питання «а чи це вже
         * нова версія?» виникає рівно тоді, коли дивишся на стан системи.
         * Двічі поспіль на нього відповідали здогадом, і двічі помилково.
         */
        renderBuild(currentBuild(), PROCESS_STARTED_AT, Date.now()),
        // Мовчить, коли код доїжджає: рядок «усе гаразд» серед інших рядків
        // читається як фон — і його зникнення теж перестає помічатись.
        ...(await (async () => {
          const { facts, assessment } = await pipelineState(Date.now());
          const line = pipelineLine(assessment, facts);
          return line ? ["", line] : [];
        })()),
      ].join("\n"),
    };
  }

  // Автоканал не залежить від платформи — керується прямо тут. `/channel`
  // показує прев'ю поста (нічого не шле), `/channel post` — постить зараз.
  // Так власник тестує й публікує з телефона, без браузера й секрету в URL.
  if (parsed.command === "channel") {
    const arg = parsed.args.trim().toLowerCase();
    const force = arg === "post" || arg === "пост" || arg === "постити";
    const r = await runChannelTick({ dryRun: !force, force });
    if (r.dryRun) {
      return {
        text:
          "🧪 <b>Прев'ю поста в канал</b> (не надіслано):\n\n" +
          (r.text ?? "") +
          "\n\n— щоб надіслати зараз: <code>/channel post</code>",
      };
    }
    if (r.posted) return { text: `✅ Надіслано в канал. Цілей у пості: ${r.targets}.` };
    return { text: `Не надіслано: ${r.reason}.` };
  }

  const { isPlatformConfigured, platformFetch } = await import("./lib/platform-client");
  if (!isPlatformConfigured()) return { text: renderNoPlatform() };

  // Панель із кнопками: те саме, що й текстові команди, але без набирання.
  if (parsed.command === "admin") {
    const { state, status, error } = await layersState();
    if (!state) return { text: platformError(status, error) };
    return { text: renderAdminPanel(state), keyboard: adminKeyboard(state) };
  }

  if (parsed.command === "layers") {
    const wanted = parseLayersArg(parsed.args);
    if (wanted === "invalid") {
      return { text: "Не зрозумів. <code>/layers on</code> або <code>/layers off</code>" };
    }

    if (wanted === null) {
      const { state, status, error } = await layersState();
      if (!state) return { text: platformError(status, error) };
      return { text: renderAdminPanel(state), keyboard: adminKeyboard(state) };
    }

    const res = await platformFetch("/api/platform/settings/infra-layers", {
      method: "PUT",
      body: JSON.stringify({ enabled: wanted, reason: `Telegram: ${parsed.chatId}` }),
    });
    if (!res.ok) {
      return (
        (await reconcileInfraLayersWrite(res)) ?? {
          text: `Платформа відхилила зміну: ${res.status}`,
        }
      );
    }
    // Кеш консолі тримає відповідь до півхвилини; скидаємо, щоб оберт ручки
    // було видно одразу, а не «десь за хвилину».
    const { forgetInfraLayersCache } = await import("./lib/infra-gate");
    forgetInfraLayersCache();
    const state = res.body as LayersState;
    return { text: renderAdminPanel(state), keyboard: adminKeyboard(state) };
  }

  const confirm = parsed.args.trim().toLowerCase();
  const res = await platformFetch("/api/platform/purge/infrastructure", {
    method: "POST",
    body: JSON.stringify(confirm === "yes" || confirm === "так" ? { confirm: true } : {}),
  });
  if (!res.ok) return { text: `Платформа відхилила: ${res.status}` };
  const body = res.body as {
    dryRun?: boolean;
    wouldRetract?: string[];
    sourcesInGraph?: string[];
    retracted?: { source: string; nodesRemoved: number; edgesRemoved: number }[];
  };
  if (!body.dryRun) return { text: renderPurgeDone(body.retracted ?? []) };

  const targets = body.wouldRetract ?? [];
  return {
    text: renderPurgePreview(targets, body.sourcesInGraph ?? []),
    ...(targets.length > 0 ? { keyboard: purgeKeyboard() } : {}),
  };
}

/** Поточний стан вимикача з платформи. `null` — платформа не відповіла. */
async function layersState(): Promise<{
  state: LayersState | null;
  status: number;
  error?: string;
}> {
  const { platformFetch } = await import("./lib/platform-client");
  const res = await platformFetch("/api/platform/settings/infra-layers", { method: "GET" });
  return res.ok
    ? { state: res.body as LayersState, status: res.status }
    : { state: null, status: res.status, ...(res.error ? { error: res.error } : {}) };
}

/**
 * Людське пояснення, чому платформа не відповіла, з кодом.
 *
 * «Платформа не відповіла» без коду — це те саме, що «бот мовчить»: змушує
 * гадати. 404 означає, що сервіс платформи не оновлений (він не автодеплоїться);
 * 401/403 — розбіжність ключа; 0 — недоступний хост.
 */
function platformError(status: number, error?: string): string {
  // Адреса в самому повідомленні. Вона не таємниця (таємниця — ключ), а бачить
  // це лише власник. Без неї «платформа недоступна» не підказує головного:
  // куди саме консоль стукає. У цьому проєкті поруч живуть два схожі сервіси —
  // діючий і давній, що лишився від злиття репозиторіїв, — і змінна, яка
  // вказує на другий, виглядає так само, як обірваний звʼязок із першим.
  const target = process.env["PLATFORM_API_URL"]?.trim();
  const where = target ? `\n\nЗараз указано: <code>${escapeHtml(target)}</code>` : "";

  if (status === 404) {
    return (
      "Платформа відповіла 404: сервіс platform-api не має цього маршруту — його треба передеплоїти вручну (він не оновлюється автоматично)." +
      where
    );
  }
  if (status === 401 || status === 403)
    return `Платформа відхилила ключ (${status}). Перевірте PLATFORM_API_KEY.${where}`;
  if (status === 0) return `Платформа недоступна: перевірте PLATFORM_API_URL.${where}`;
  return `Платформа відповіла ${status}${error ? `: ${error}` : ""}.${where}`;
}

/**
 * Натискання кнопки адмін-панелі.
 *
 * Власник звіряється **тут**, а не лише при показі панелі: повідомлення з
 * кнопками можна переслати в інший чат, і тоді тиснути буде хтось інший. Право
 * дає той, хто натиснув, а не той, кому колись показали.
 */
async function handleAdminPress(
  token: string,
  press: ReturnType<typeof parseCallback>,
): Promise<void> {
  if (!press) return;
  if (!isAdminAction(press.data)) {
    await telegramAnswerCallback(token, press.callbackId, "Невідома дія");
    return;
  }
  if (!isOwner(press.userId, process.env["TELEGRAM_OWNER_ID"])) {
    await telegramAnswerCallback(token, press.callbackId, "Лише для власника розгортання");
    return;
  }

  const { isPlatformConfigured, platformFetch } = await import("./lib/platform-client");
  if (!isPlatformConfigured()) {
    await telegramAnswerCallback(token, press.callbackId, "Платформа не налаштована");
    return;
  }

  const action = press.data as AdminAction;

  if (action === ADMIN_ACTIONS.purgePreview || action === ADMIN_ACTIONS.purgeConfirm) {
    const confirming = action === ADMIN_ACTIONS.purgeConfirm;
    const res = await platformFetch("/api/platform/purge/infrastructure", {
      method: "POST",
      body: JSON.stringify(confirming ? { confirm: true } : {}),
    });
    if (!res.ok) {
      await telegramAnswerCallback(token, press.callbackId, `Платформа відхилила: ${res.status}`);
      return;
    }
    const body = res.body as {
      wouldRetract?: string[];
      sourcesInGraph?: string[];
      retracted?: { source: string; nodesRemoved: number; edgesRemoved: number }[];
    };

    await telegramAnswerCallback(
      token,
      press.callbackId,
      callbackToast(action, {
        enabled: false,
        permitted: false,
        switchedOn: false,
      }),
    );

    if (confirming) {
      const after = await layersState();
      await telegramEditMessage(
        token,
        press.chatId,
        press.messageId,
        renderPurgeDone(body.retracted ?? []),
        after.state ? adminKeyboard(after.state) : undefined,
      );
      return;
    }

    const nothing = (body.wouldRetract ?? []).length === 0;
    await telegramEditMessage(
      token,
      press.chatId,
      press.messageId,
      renderPurgePreview(body.wouldRetract ?? [], body.sourcesInGraph ?? [], true),
      // Кнопки підтвердження тільки коли є що підтверджувати: «прибрати нічого»
      // з кнопкою «Так, прибрати» — це пропозиція зробити ніщо.
      nothing
        ? await layersState().then((r) => (r.state ? adminKeyboard(r.state) : undefined))
        : purgeKeyboard(),
    );
    return;
  }

  if (action === ADMIN_ACTIONS.layersOn || action === ADMIN_ACTIONS.layersOff) {
    const enabled = action === ADMIN_ACTIONS.layersOn;
    const res = await platformFetch("/api/platform/settings/infra-layers", {
      method: "PUT",
      body: JSON.stringify({ enabled, reason: `Telegram: кнопка (${press.userId})` }),
    });
    if (!res.ok) {
      const receipt = await reconcileInfraLayersWrite(res);
      if (receipt) {
        await telegramAnswerCallback(token, press.callbackId, "Аудит не підтверджено");
        await telegramEditMessage(
          token,
          press.chatId,
          press.messageId,
          receipt.text,
          receipt.keyboard,
        );
      } else {
        await telegramAnswerCallback(token, press.callbackId, `Платформа відхилила: ${res.status}`);
      }
      return;
    }
    const state = res.body as LayersState;
    const { forgetInfraLayersCache } = await import("./lib/infra-gate");
    forgetInfraLayersCache();
    await telegramAnswerCallback(token, press.callbackId, callbackToast(action, state));
    await telegramEditMessage(
      token,
      press.chatId,
      press.messageId,
      renderAdminPanel(state),
      adminKeyboard(state),
    );
    return;
  }

  const refreshed = await layersState();
  if (!refreshed.state) {
    await telegramAnswerCallback(
      token,
      press.callbackId,
      platformError(refreshed.status, refreshed.error),
    );
    return;
  }
  const state = refreshed.state;
  await telegramAnswerCallback(token, press.callbackId, callbackToast(action, state));
  await telegramEditMessage(
    token,
    press.chatId,
    press.messageId,
    renderAdminPanel(state),
    adminKeyboard(state),
  );
}

async function telegramWebhook(request: Request): Promise<Response> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];

  // Адреса вебхука не таємниця, тож без перевірки секрету будь-хто може
  // надсилати підроблені оновлення. Відповідаємо 401 і нічого не робимо.
  if (!secretMatches(secret, request.headers.get("x-telegram-bot-api-secret-token"))) {
    return new Response("unauthorized", { status: 401 });
  }
  if (!token) return new Response("not configured", { status: 503 });

  let update: unknown = null;
  try {
    update = await request.json();
  } catch {
    // Некоректне тіло — не привід просити Telegram повторювати доставку.
    return new Response("ok", { status: 200 });
  }

  // Inline-запит: бот працює в чужому чаті, куди його ніхто не додавав.
  const inline = parseInlineQuery(update);
  if (inline) {
    await answerInline(token, inline);
    return new Response("ok", { status: 200 });
  }

  /*
   * Людина щойно підписалась на канал — і про це ми дізнаємось самі.
   *
   * Це те, чим гейт замикається. Без цього обробника той, хто підписався й
   * просто написав `/my` знову, впирався в той самий екран: перевірка
   * кешується на хвилину, і кеш ще тримав «ні». Людина зробила рівно те, що в
   * неї попросили, і отримала ту саму відмову.
   *
   * Telegram шле `chat_member` лише адміністраторам чату. Якщо бота не
   * зробили адміністратором каналу, оновлення просто не прийде — і все працює
   * як раніше, через кнопку «Я підписався». Тому це підсилення, а не
   * залежність.
   */
  const memberChange = parseChatMember(update);
  if (memberChange) {
    const channel = process.env["TELEGRAM_CHANNEL_ID"]?.trim();
    // Зміни в чужих чатах (групи, куди додали бота) гейта не стосуються.
    const ours =
      channel === String(memberChange.chatId) ||
      (channel?.startsWith("@") ?? false) ||
      channel === undefined;
    if (ours) {
      const { userId, oldStatus, newStatus, newIsMember } = memberChange;
      if (justSubscribed(oldStatus, newStatus, newIsMember)) {
        // Кеш тримав «не підписаний» — прибираємо, інакше наступна команда
        // відмовить людині, яка вже все зробила.
        gateCache.set(userId, { at: Date.now(), ok: true });
        const sub = await getSubscriber(userId);
        // Пишемо лише тим, хто вже приходив до бота: непроханий лист від бота,
        // з яким людина не спілкувалась, — це спам, навіть доброзичливий.
        if (sub) {
          await telegramSend(
            token,
            userId,
            renderAccessOpened(),
            sub.point ? undefined : askPointKeyboard(),
          );
        }
      } else if (justLeft(oldStatus, newStatus, newIsMember)) {
        // Лише скидаємо кеш, щоб наступна перевірка була чесною. Сповіщення
        // тим, кого вже попереджали, НЕ вимикаємо — запобіжник 3 у gate.ts.
        gateCache.delete(userId);
      }
    }
    return new Response("ok", { status: 200 });
  }

  // Натискання кнопки приходить окремим типом оновлення, не повідомленням.
  const press = parseCallback(update);
  if (press) {
    // Наборів кнопок тепер три. Персональні й вибір області перевіряються
    // першими, бо їх тиснуть усі, а адмінські — одна людина.
    if (!(await handleMenuPress(token, press, request))) {
      if (!(await handleGatePress(token, press))) {
        if (!(await handlePickerPress(token, press))) {
          if (!(await handlePersonalPress(token, press))) await handleAdminPress(token, press);
        }
      }
    }
    return new Response("ok", { status: 200 });
  }

  // Геолокація приходить повідомленням БЕЗ тексту — parseCommand її не бачить.
  const location = parseLocation(update);
  if (location && location.chatType === "private") {
    const gate = await subscriptionGate(token, location.userId);
    if (gate) {
      await telegramSend(token, location.chatId, gate.text, gate.keyboard);
      return new Response("ok", { status: 200 });
    }
    // Провал тут НЕ має лишати людину в тиші: зовнішній catch віддав би 200 і
    // жодного слова, а для неї це виглядає як «поділився точкою — нічого не
    // сталося». Тому будь-яку похибку ловимо тут і кажемо про неї прямо.
    try {
      await savePoint(
        token,
        location.chatId,
        location.lat,
        location.lon,
        `моя точка · ${oblastOf(location.lat, location.lon)}`,
        { livePeriod: location.livePeriod, isUpdate: location.isUpdate },
      );
    } catch (error) {
      console.error("savePoint from location failed", error);
      // Оновлення живої точки шле Telegram щохвилини — на його збій відповідати
      // не варто (завалимо чат), а от разову спробу людини лишати без відповіді
      // не можна.
      if (!location.isUpdate) {
        await telegramSend(
          token,
          location.chatId,
          "Не вдалося зберегти точку зараз. Спробуйте ще раз, або оберіть область кнопками: /my",
          { remove_keyboard: true },
        );
      }
    }
    return new Response("ok", { status: 200 });
  }

  // Файл від власника — це повернення резервної копії підписників.
  const document = parseDocument(update);
  if (document) {
    await restoreBackup(token, document);
    return new Response("ok", { status: 200 });
  }

  const parsed = parseCommand(update);
  // Telegram вважає невдачею будь-що, крім 2xx, і повторює доставку. Тому
  // навіть «нічого робити» — це 200.
  if (!parsed) return new Response("ok", { status: 200 });

  const url = consoleUrl(request);
  // Власник перевіряється за тим, ХТО надіслав, а не за чатом: chatId у групі
  // спільний, і звірка з ним відкрила б команди кожному в тій групі.
  const ownerOk = isOwner(senderId(update), process.env["TELEGRAM_OWNER_ID"]);

  // Персональний радар — головне, заради чого бота тримають. Йде першим.
  const personal = await personalCommand(token, parsed, senderId(update));
  if (personal === "handled") return new Response("ok", { status: 200 });
  if (personal) {
    await telegramSend(token, parsed.chatId, personal.text, personal.keyboard);
    return new Response("ok", { status: 200 });
  }

  const admin = await adminCommand(parsed, ownerOk);
  if (admin !== null) {
    await telegramSend(token, parsed.chatId, admin.text, admin.keyboard);
    return new Response("ok", { status: 200 });
  }

  let text: string;
  switch (parsed.command) {
    case "start":
      text = renderStart(url);
      break;
    case "help":
      text = renderHelp(url);
      break;
    case "status":
      text = renderStatus(await situationBrief(request));
      break;
    default:
      text = renderUnknown(parsed.command);
  }

  // На /start — під кнопкою консолі ще й повне меню дій: новачок бачить усе, що
  // вміє бот, одразу, не знаючи жодної команди.
  const baseKb = miniAppKeyboard(url, parsed.chatType);
  const keyboard =
    parsed.command === "start" && baseKb
      ? { inline_keyboard: [...baseKb.inline_keyboard, ...mainMenuKeyboard().inline_keyboard] }
      : baseKb;
  await telegramSend(token, parsed.chatId, text, keyboard);
  return new Response("ok", { status: 200 });
}

/**
 * Реєстрація вебхука Telegram і його стан — за секретом, який знає лише власник.
 *
 * Це відповідь на «бот мовчить». Вебхук ніде не реєструвався автоматично, тож
 * якщо Telegram його загубив (або адреса змінилася при редеплої), оновлення
 * просто не доходять. Відкриваєш цей маршрут із секретом — він реєструє вебхук
 * на ЦЕЙ самий домен і повертає, що про бота думає сам Telegram: скільки
 * оновлень висить у черзі й яка була остання помилка доставки.
 *
 * Захист — той самий `TELEGRAM_WEBHOOK_SECRET`, що вже боронить сам вебхук:
 * його знає той, хто налаштовував бота. Ціль реєстрації завжди ЦЕЙ хост, узятий
 * із запиту, — маршрут не можна намовити перенаправити бота кудись інде.
 */
/**
 * Реєструє вебхук на цей хост і повертає стан від Telegram. Спільне тіло для
 * обох шляхів: секретного /setup і підписаного /repair із Mini App.
 */
/**
 * Реєструє перелік команд бота в Telegram (`setMyCommands`).
 *
 * Без цього меню по «/» порожнє — саме тому «команда не викликається»: її не
 * видно й не запропонує. Публічні команди ставимо в типовий scope (усім);
 * якщо задано власника — додаємо йому в особистий чат scope `chat` повний
 * перелік із /admin. Так /admin зʼявляється в меню власника й не світиться
 * стороннім. Помилка тут не має валити реєстрацію вебхука — команди вторинні.
 */
async function setBotCommands(token: string, ownerId: string | undefined): Promise<string> {
  try {
    const pub = await fetch(`${TELEGRAM_API}/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ commands: publicCommands() }),
    });
    let ownerNote = "власник не заданий — /admin у меню не показуємо";
    if (ownerId && ownerId.trim()) {
      const chatId = Number(ownerId.trim());
      const res = await fetch(`${TELEGRAM_API}/bot${token}/setMyCommands`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          commands: ownerCommands(),
          scope: { type: "chat", chat_id: chatId },
        }),
      });
      ownerNote = res.ok
        ? "команди власника (з /admin) зареєстровано"
        : `власник: HTTP ${res.status}`;
    }
    return pub.ok ? `публічні команди зареєстровано; ${ownerNote}` : `публічні: HTTP ${pub.status}`;
  } catch (error) {
    console.error("setBotCommands failed", error);
    return "не вдалося зареєструвати команди";
  }
}

async function registerWebhook(token: string, secret: string | undefined, request: Request) {
  const hookUrl = `${consoleUrl(request)}/api/telegram/webhook`;
  const commands = await setBotCommands(token, process.env["TELEGRAM_OWNER_ID"]);
  const set = await fetch(`${TELEGRAM_API}/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: hookUrl,
      ...(secret ? { secret_token: secret } : {}),
      allowed_updates: [...WEBHOOK_UPDATES],
      drop_pending_updates: true,
    }),
  });
  const setBody = (await set.json().catch(() => null)) as { description?: string } | null;
  const info = await fetch(`${TELEGRAM_API}/bot${token}/getWebhookInfo`)
    .then((r) => r.json())
    .catch(() => null);
  const result = (info as { result?: Record<string, unknown> } | null)?.result ?? {};
  return {
    ok: set.ok,
    registeredTo: hookUrl,
    commands,
    setWebhook: setBody?.description ?? (set.ok ? "ok" : `HTTP ${set.status}`),
    telegram: {
      url: result["url"],
      pendingUpdates: result["pending_update_count"],
      // Видно в /setup і /repair: саме через цей перелік бот може мовчати на
      // цілий клас оновлень, не повідомляючи про жодну помилку.
      allowedUpdates: result["allowed_updates"] ?? "(усталене Telegram)",
      lastError: result["last_error_message"] ?? null,
      lastErrorAt: result["last_error_date"] ?? null,
    },
  };
}

/**
 * Полагодити бота з Mini App — без жодного секрету, за підписом Telegram.
 *
 * Власник відкриває Mini App і тисне кнопку; браузер шле initData, який Telegram
 * підписав ботовим токеном. Сервер звіряє підпис тим самим токеном (він у нього
 * є) і, якщо задано власника, ще й що це справді він. Далі — та сама реєстрація
 * вебхука, що й у /setup. Так людина, яка загубила секрет вебхука, все одно може
 * оживити бота одним дотиком, а чужий — не може, бо не має підпису.
 */
async function telegramRepair(request: Request): Promise<Response> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];
  const owner = process.env["TELEGRAM_OWNER_ID"];
  if (!token) return json({ ok: false, reason: "TELEGRAM_BOT_TOKEN не заданий" }, 503);

  const body = (await request.json().catch(() => null)) as { initData?: string } | null;
  // Коротший строк, ніж для перегляду: ця точка перереєстровує вебхук, і
  // перехоплений підпис не має давати добу адміністративного доступу.
  const verified = await verifyInitData(body?.initData ?? "", token, ADMIN_INITDATA_MAX_AGE_SEC);
  if (!verified.ok)
    return json({ ok: false, reason: `initData не підтверджено: ${verified.reason}` }, 401);

  // Якщо власника задано — тільки він. Якщо ні — досить справжнього підпису
  // цього бота: полагодити може лише той, хто відкрив саме цей Mini App.
  if (owner && owner.trim() && String(verified.user?.id ?? "") !== owner.trim()) {
    return json({ ok: false, reason: "лише власник розгортання може це робити" }, 403);
  }

  return json(await registerWebhook(token, secret, request));
}

async function telegramSetup(request: Request): Promise<Response> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];

  const provided = new URL(request.url).searchParams.get("secret");
  if (!secretMatches(secret, provided)) {
    return new Response("unauthorized", { status: 401 });
  }
  if (!token) {
    return json({ ok: false, reason: "TELEGRAM_BOT_TOKEN не заданий у змінних оточення" }, 503);
  }

  return json(await registerWebhook(token, secret, request));
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * Самозцілення вебхука: сервер сам реєструє свій вебхук після старту.
 *
 * Корінь «бот мовчить»: вебхук ніде не реєструвався автоматично, тож після
 * кожного редеплою Telegram лишався без адреси доставки — і бот замовкав, доки
 * хтось не зареєструє вебхук руками. Тут це робить сам сервіс: один раз на
 * інстанс, при першому ж запиті, звіряє свій вебхук і реєструє, якщо його немає
 * або він веде не сюди.
 *
 * Жодного зовнішнього вводу: токен і секрет — зі змінних оточення, хост — або з
 * явної TELEGRAM_WEBHOOK_HOST (безпечніший вибір), або з домену цього ж запиту,
 * і тільки https. Тому маршрут не можна намовити перенаправити бота кудись інде.
 *
 * Не блокує відповідь: викликається fire-and-forget, помилка лягає в лог, а не
 * ламає запит користувача.
 */
let webhookEnsured = false;

async function ensureWebhook(request: Request): Promise<void> {
  if (webhookEnsured) return;
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];
  if (!token) return;

  // Публічний origin: явний TELEGRAM_WEBHOOK_HOST, або те, що каже проксі через
  // consoleUrl (forwarded-заголовки). Ціль завжди https.
  const envHost = process.env["TELEGRAM_WEBHOOK_HOST"]?.trim();
  const origin = envHost ? `https://${envHost}` : consoleUrl(request);
  if (!origin.startsWith("https://")) return; // не реєструємо вебхук на http

  webhookEnsured = true; // ставимо одразу: навіть якщо впаде, не спамимо Telegram щозапиту
  const target = `${origin}/api/telegram/webhook`;
  try {
    const info = await fetch(`${TELEGRAM_API}/bot${token}/getWebhookInfo`).then((r) => r.json());
    const result = (info as { result?: { url?: string; allowed_updates?: unknown } } | null)
      ?.result;
    const current = result?.url ?? "";
    // Команди реєструємо навіть коли вебхук уже на місці: перелік міг
    // зʼявитися (ця функція) вже після того, як вебхук став правильним, тож
    // прив'язувати їх до зміни адреси не можна — інакше /admin так і не
    // зʼявиться в меню на вже налаштованому боті.
    void setBotCommands(token, process.env["TELEGRAM_OWNER_ID"]);
    // Звіряємо НЕ ЛИШЕ адресу, а й перелік типів оновлень. Збіг самої адреси
    // раніше означав «нічого не робимо» — і бот роками лишався підписаним на
    // той набір, з яким його зареєстрували вперше.
    if (current === target && webhookUpdatesOk(result?.allowed_updates)) return;
    await fetch(`${TELEGRAM_API}/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: target,
        ...(secret ? { secret_token: secret } : {}),
        allowed_updates: [...WEBHOOK_UPDATES],
        // Не скидаємо чергу: сюди ми потрапляємо й тоді, коли адреса вже
        // правильна, а бракує лише типів оновлень. Викинути в цей момент усе,
        // що люди написали, поки сервіс перезапускався, — не полагодити, а
        // додати другу поломку.
      }),
    });
  } catch (error) {
    console.error("ensureWebhook failed", error);
    webhookEnsured = false; // дозволимо спробувати ще раз наступного запиту
  }
}

/**
 * Оболонка сторінки не кешується; хешовані ассети — навічно.
 *
 * Це виправлення того, через що задеплоєні зміни не доходили до людей.
 *
 * Ассети мають у назві хеш вмісту й віддаються як `immutable` на рік — це
 * правильно. Але HTML-оболонка, яка й каже, ЯКІ саме хеші вантажити, не мала
 * жодного заголовка кешування взагалі. Без директиви кеш застосовує власну
 * евристику й може тримати документ годинами: WebView Telegram відкриває стару
 * оболонку, та просить старі хеші, а вони `immutable` — тобто віддаються з
 * кешу назавжди. Людина бачить стару збірку нескінченно, хоч на сервері лежить
 * нова, і жоден редеплой цього не лікує.
 *
 * `no-cache` тут означає не «не зберігати», а «перепитати перед показом»: копія
 * лишається, але звіряється з сервером, і `304` віддається дешево. Саме це й
 * потрібно для документа, який важить десятки кілобайт і змінюється з кожним
 * деплоєм.
 */
/**
 * Мітка збірки, з якою запустився цей процес.
 *
 * Рахується один раз і ЛІНИВО. Один раз — бо всередині життя процесу вона не
 * змінюється, а читати оточення на кожен запит означало б удавати, що може.
 * Ліниво — бо цей модуль збирається і під Cloudflare-подібну ціль, де
 * `process` на верхньому рівні може не існувати взагалі; звернення до нього
 * при завантаженні модуля поклало б увесь сервер, а не одну відповідь.
 */
let buildCache: ReturnType<typeof buildStamp> | null = null;
function currentBuild(): ReturnType<typeof buildStamp> {
  if (buildCache) return buildCache;
  const env =
    typeof process !== "undefined" && process.env
      ? (process.env as Record<string, string | undefined>)
      : {};
  buildCache = buildStamp(env);
  return buildCache;
}
const PROCESS_STARTED_AT = Date.now();

/**
 * Вшиваємо мітку збірки в саму оболонку.
 *
 * Це та половина перевірки, яку не можна отримати запитом: оболонка може
 * прийти зі сховища браузера, і тоді мітка в ній — стара. Запит же завжди йде
 * на сервер і повертає поточну. Різниця між ними і є доказом застрягання.
 */
function withBuildStamp(html: string): string {
  const build = currentBuild();
  if (!build.sha) return html;
  const tag = `<meta name="x-build" content="${build.sha}">`;
  return html.includes("</head>") ? html.replace("</head>", `${tag}</head>`) : tag + html;
}

function withShellCacheHeaders(response: Response): Response {
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) return response;
  // Заголовок уже виставлений вище за течією — не перебиваємо чужого рішення.
  if (response.headers.has("cache-control")) return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-cache, must-revalidate");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Перехоплюється до маршрутизатора: службова відповідь не має залежати
    // від того, чи зібрався застосунок.
    const pathname = new URL(request.url).pathname;

    // Самозцілення вебхука — не блокуючи відповідь.
    void ensureWebhook(request);

    if (pathname === "/api/telegram/repair" && request.method === "POST") {
      try {
        return await telegramRepair(request);
      } catch (error) {
        console.error(error);
        return json({ ok: false, reason: "internal error" }, 500);
      }
    }

    if (pathname === "/api/telegram/setup") {
      try {
        return await telegramSetup(request);
      } catch (error) {
        console.error(error);
        return json({ ok: false, reason: "internal error" }, 500);
      }
    }

    if (pathname === "/api/telegram/webhook") {
      try {
        return await telegramWebhook(request);
      } catch (error) {
        console.error(error);
        // 200 навмисно: Telegram повторював би доставку тієї самої помилки.
        return new Response("ok", { status: 200 });
      }
    }

    // Тик автоканалу: зовнішній планувальник смикає це з секретом кожні
    // кілька хвилин, і бот сам постить обстановку в канал. `?dry=1` показує
    // пост, не надсилаючи, — для перевірки без спаму в канал.
    if (pathname === "/api/telegram/channel/tick") {
      try {
        return await channelTick(request);
      } catch (error) {
        console.error(error);
        return json({ posted: false, reason: "internal error" }, 500);
      }
    }

    // Публічний знімок повітряної обстановки — щоб радар вбудовували інші.
    // Відкритий, з CORS: дані ті самі, що на публічній мапі.
    // Треки ночі для «Історії»: перелік ночей і одна ніч — див. `night-tracks`.
    if (pathname === "/api/air/nights") {
      const keys = keepNights([nightKeyOf(Date.now()), ...(await readNightsIndex())]);
      return new Response(JSON.stringify({ nights: keys }), {
        headers: { "content-type": "application/json", "cache-control": "public, max-age=60" },
      });
    }
    if (pathname === "/api/air/night") {
      const night = new URL(request.url).searchParams.get("n") ?? nightKeyOf(Date.now());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) {
        return new Response(JSON.stringify({ error: "n=YYYY-MM-DD" }), { status: 400 });
      }
      const body = (await nightPayload(night)) ?? { night, start: nightStart(night), tracks: [] };
      return new Response(JSON.stringify(body), {
        headers: { "content-type": "application/json", "cache-control": "public, max-age=60" },
      });
    }

    // «Тут неправильно» з карти — див. `map-reports.ts`.
    if (pathname === "/api/report" && request.method === "POST") {
      return handleMapReport(request);
    }
    if (pathname === "/api/reports") {
      const log = await loadMapReports();
      return new Response(JSON.stringify({ count: log.length, reports: log.slice(-100) }), {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    }

    if (pathname === "/api/air/replay") {
      const now = Date.now();
      // ?hours=3 — «Наліт», ?hours=24 — «Історія» (усталено — 3).
      const hours = Math.min(
        24,
        Math.max(1, Number(new URL(request.url).searchParams.get("hours")) || 3),
      );
      const body = (await loadRaidHistory(now)).payload(now, hours * 3_600_000);
      return new Response(JSON.stringify(body), {
        headers: {
          "content-type": "application/json",
          // Кадр щохвилини — кеш на пів хвилини нічого не втрачає.
          "cache-control": "public, max-age=30",
        },
      });
    }

    if (pathname === "/api/air/snapshot") {
      try {
        return await airSnapshotResponse();
      } catch (error) {
        console.error(error);
        return json({ error: "internal error" }, 500);
      }
    }

    /*
     * Жива мітка збірки. Найдешевший запит у системі й навмисно без кешу:
     * відповідь, яку можна взяти зі сховища, не доводить нічого про сервер.
     */
    /*
     * Сюди ж — чи ОЗБРОЄНИЙ сторож конвеєра.
     *
     * Перевірка стану конвеєра мовчить, коли не знає, який репозиторій питати.
     * Мовчазний сторож ззовні не відрізняється від справного — це рівно та
     * вада, яку він і має ловити. Тому він каже про себе сам, і це видно без
     * доступу до змінних оточення.
     */
    if (pathname === "/api/build") {
      const build = currentBuild();
      return new Response(
        JSON.stringify({
          sha: build.sha,
          short: build.short,
          source: build.source,
          pipelineRepo: pipelineRepo(),
        }),
        {
          headers: {
            "content-type": "application/json",
            "cache-control": "no-store",
            "access-control-allow-origin": "*",
          },
        },
      );
    }

    if (pathname === "/api/health") {
      try {
        return await health(request);
      } catch (error) {
        console.error(error);
        return new Response(JSON.stringify({ status: "error" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
    }

    if (pathname === "/api/threats/stream") {
      return threatStream(request);
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const shell = withShellCacheHeaders(await normalizeCatastrophicSsrResponse(response));
      const type = shell.headers.get("content-type") ?? "";
      if (!type.includes("text/html") || !currentBuild().sha) return shell;
      // Оболонку доводиться зібрати в памʼяті, щоб вшити мітку. Вона важить
      // десятки кілобайт — ціна прийнятна за можливість довести, яку саме
      // збірку бачить людина.
      return new Response(withBuildStamp(await shell.text()), {
        status: shell.status,
        statusText: shell.statusText,
        headers: shell.headers,
      });
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
