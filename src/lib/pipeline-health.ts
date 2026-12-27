/**
 * Чи доїжджає написаний код до людей.
 *
 * ## Навіщо це існує
 *
 * 15.09 о 17:19 у `package.json` додали залежність, а лок не оновили.
 * `bun install --frozen-lockfile` на такій розбіжності падає, і bun вмикає цей
 * режим САМ, коли в оточенні `CI=true`. Тож упала і перевірка, і збірка — тієї
 * самої хвилини. Далі добу три сесії писали код, який фізично не міг доїхати, і
 * шукали вади в тому, що бачили на екрані, тобто у вчорашній збірці.
 *
 * Жодне з виправлень не було зайвим, але жодне й не допомогло: дефект був не в
 * коді, а в тому, що конвеєр став МОВЧКИ. Прилад, який цього не показує, і є
 * справжня вада — вона повторюється з будь-якою наступною причиною зупинки.
 *
 * ## Чому це питання до самої системи, а не до дошки CI
 *
 * Дошку треба ПІТИ й подивитись, і саме цього ніхто не робить, поки все
 * начебто працює. Натомість запущена збірка знає свій коміт і може спитати, що
 * зараз у гілці. Розбіжність між «що я» і «що має бути» — це вимір, і система
 * здатна зробити його сама, без людини.
 *
 * ## Три різні стани, які не можна плутати
 *
 * • **Перевірка червона** — нічого не поїде, і винен код. Треба лагодити.
 * • **Перевірка зелена, а збірка відстала** — код здоровий, став конвеєр.
 *   Лагодити треба розгортання, а не код, і це протилежні дії.
 * • **Невідомо** — не змогли спитати. Це теж стан, і мовчати про нього чесніше,
 *   ніж видати «усе гаразд»: саме таке «гаразд» і коштувало доби.
 */

/** Скільки чекати, перш ніж відставання вважати зупинкою, а не деплоєм у дорозі. */
export const DEPLOY_GRACE_MS = 30 * 60 * 1000;

export type CiConclusion = "success" | "failure" | "pending" | "unknown";

export interface CheckRun {
  name?: string;
  status?: string;
  conclusion?: string | null;
}

/**
 * Чи це перевірка коду, а не доставка. Job-и деплою (`deploy` у
 * deploy-platform.yml і deploy-console.yml) теж приходять у `check-runs`, але
 * їхнє падіння — не «винен код»: 22.10 deploy-platform упав на «Invalid
 * RAILWAY_TOKEN» (токени анульовано інцидентом Railway), CI на тому ж коміті
 * був зелений, а власник отримав «Перевірка червона… лагодити треба код… лок
 * не збігається з package.json». Тобто протилежну дію до потрібної.
 */
export function isCodeCheck(run: CheckRun): boolean {
  return !/^deploy\b/i.test(run.name ?? "");
}

const WAITING = new Set(["queued", "in_progress", "requested", "waiting", "pending"]);

/** Зведення перевірок коду на коміті. Деплой сюди не входить — див. `isCodeCheck`. */
export function ciConclusionOf(all: readonly CheckRun[]): CiConclusion {
  const runs = all.filter(isCodeCheck);
  if (runs.length === 0) return "unknown";
  if (runs.some((r) => r.conclusion === "failure" || r.conclusion === "timed_out")) {
    return "failure";
  }
  // Один зелений job не підтверджує решту (скасовані, пропущені чи невідомі).
  if (runs.some((r) => typeof r.name !== "string" || !r.name.trim())) return "unknown";
  if (runs.some((r) => r.status !== "completed" && !WAITING.has(r.status ?? ""))) {
    return "unknown";
  }
  // «Ще йде» — не «впала»: інакше кожен пуш піднімав би тривогу.
  if (runs.some((r) => r.status !== "completed")) return "pending";
  return runs.every((r) => r.conclusion === "success") ? "success" : "unknown";
}

/** Validate the observed check-run without trusting an incomplete response. */
function parseCheckRun(raw: unknown): CheckRun | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { name, status, conclusion } = raw as Record<string, unknown>;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof status !== "string" ||
    (status !== "completed" && !WAITING.has(status)) ||
    (conclusion !== null && (typeof conclusion !== "string" || !conclusion.trim())) ||
    (status !== "completed" && conclusion !== null)
  )
    return null;
  return { name, status, conclusion };
}

/**
 * A partial page cannot certify a green commit. A confirmed failed code check
 * on the observed page is still evidence of failure, even with unseen checks.
 * This verifies the envelope only; it neither fetches more pages nor assumes
 * the supplied check set equals every repository-required gate.
 */
export function ciConclusionFromEnvelope(raw: unknown): CiConclusion {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return "unknown";
  const { total_count: total, check_runs: items } = raw as Record<string, unknown>;
  if (!Array.isArray(items)) return "unknown";
  const valid = items.map(parseCheckRun).filter((run): run is CheckRun => run !== null);
  if (
    valid.some(
      (run) =>
        isCodeCheck(run) &&
        run.status === "completed" &&
        (run.conclusion === "failure" || run.conclusion === "timed_out"),
    )
  )
    return "failure";
  if (
    typeof total !== "number" ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    total !== items.length ||
    valid.length !== items.length
  )
    return "unknown";
  return ciConclusionOf(valid);
}

export interface PipelineFacts {
  /** Коміт, з якого зібрана ЦЯ збірка. `null` — оточення не сказало. */
  deployedSha: string | null;
  /** Коміт, який зараз у головній гілці. `null` — не змогли спитати. */
  headSha: string | null;
  /** Коли зʼявився цей коміт, мс. `null` — невідомо. */
  headAt: number | null;
  /** Чим скінчилась перевірка на цьому коміті. */
  ci: CiConclusion;
}

export type PipelineLevel = "ok" | "ci-broken" | "deploy-stuck" | "pending" | "unknown";

export interface PipelineAssessment {
  level: PipelineLevel;
  /** Одним рядком: що саме сталося. */
  reason: string;
  /** Скільки збірка відстає за часом, мс. `null` — незастосовно. */
  behindMs: number | null;
}

/**
 * Оцінка стану конвеєра.
 *
 * Порядок перевірок не випадковий: спершу «чи є з чим порівнювати», далі «чи
 * здоровий код», і лише потім «чи їде». Червона перевірка пояснює відставання
 * повністю, і називати обидва стани одразу означало б давати дві різні
 * інструкції на одну причину.
 */
export function assessPipeline(facts: PipelineFacts, now: number): PipelineAssessment {
  if (!facts.deployedSha || !facts.headSha) {
    return {
      level: "unknown",
      reason: !facts.deployedSha
        ? "невідомо, з якого коміту зібрана ця збірка"
        : "не вдалося дізнатись, що зараз у гілці",
      behindMs: null,
    };
  }

  const sameCommit = facts.deployedSha === facts.headSha;
  if (facts.ci === "failure") {
    return {
      level: "ci-broken",
      reason: sameCommit
        ? "збірка відповідає верхівці гілки, але перевірка цього коміту червона"
        : "перевірка на верхівці гілки червона — звідси не поїде нічого",
      behindMs: sameCommit ? 0 : facts.headAt === null ? null : Math.max(0, now - facts.headAt),
    };
  }

  // Без підтвердженої перевірки не приписуємо відставання деплою і не
  // закриваємо попередню тривогу, навіть коли коміти вже збіглися.
  if (facts.ci !== "success") {
    return {
      level: facts.ci === "pending" ? "pending" : "unknown",
      reason:
        (sameCommit ? "коміти збігаються; " : "збірка відстала; ") +
        (facts.ci === "pending" ? "перевірка ще триває" : "результат перевірки не підтверджено"),
      behindMs: sameCommit ? 0 : facts.headAt === null ? null : Math.max(0, now - facts.headAt),
    };
  }
  if (sameCommit) {
    return { level: "ok", reason: "збірка відповідає верхівці гілки", behindMs: 0 };
  }

  /*
   * Відстала збірка — ще не поломка: деплой триває хвилини. Поломкою це стає
   * тоді, коли часу вже точно вистачило. Без відмітки часу коміту судити нема
   * на чому — тоді мовчимо, а не вгадуємо.
   */
  if (facts.headAt === null) {
    return {
      level: "unknown",
      reason: "збірка відстала, але невідомо, відколи — судити нема на чому",
      behindMs: null,
    };
  }

  const behindMs = Math.max(0, now - facts.headAt);
  if (behindMs < DEPLOY_GRACE_MS) {
    return {
      level: "pending",
      reason: "збірка відстала, але час очікування ще не минув",
      behindMs,
    };
  }

  return {
    level: "deploy-stuck",
    reason: "спостережені перевірки успішні, але збірка так і не оновилась — став конвеєр",
    behindMs,
  };
}

function hours(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} хв`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} год ${min % 60} хв` : `${Math.floor(h / 24)} д ${h % 24} год`;
}

const SHORT = (sha: string | null) => (sha ? sha.slice(0, 7) : "—");

/**
 * Рядок для `/stats`.
 *
 * Мовчить, коли все гаразд: рядок «конвеєр працює» серед інших рядків читається
 * як фон і перестає помічатись — рівно як і його зникнення.
 */
export function pipelineLine(a: PipelineAssessment, facts: PipelineFacts): string | null {
  if (a.level === "ok") return null;
  if (a.level === "unknown" || a.level === "pending") return `⚙️ Конвеєр: ${a.reason}`;
  const sameFailed = a.level === "ci-broken" && facts.deployedSha === facts.headSha;
  const behind = a.behindMs === null || sameFailed ? "" : ` (${hours(a.behindMs)})`;
  return [
    `🛑 <b>${sameFailed ? "Перевірка збірки червона" : "Код не доїжджає до людей"}</b>${behind}`,
    a.reason,
    `Зібрано з <code>${SHORT(facts.deployedSha)}</code>, у гілці <code>${SHORT(facts.headSha)}</code>`,
  ].join("\n");
}

/**
 * Повідомлення власнику — з конкретною наступною дією.
 *
 * Діагноз без дії — це те саме мовчання, лише багатослівне: власник бачить
 * «щось не так» і не знає, куди йти. Дії для двох станів РІЗНІ й протилежні:
 * червона перевірка — лагодити код, застряглий деплой — лагодити розгортання.
 */
export function renderPipelineAlert(a: PipelineAssessment, facts: PipelineFacts): string {
  const behind =
    a.behindMs === null || (a.level === "ci-broken" && facts.deployedSha === facts.headSha)
      ? ""
      : ` вже ${hours(a.behindMs)}`;
  const head = `Зібрано з <code>${SHORT(facts.deployedSha)}</code>, у гілці <code>${SHORT(facts.headSha)}</code>.`;
  if (a.level === "ci-broken") {
    return [
      `🛑 <b>Перевірка червона${behind}</b>`,
      "",
      facts.deployedSha === facts.headSha
        ? "Збірка відповідає верхівці гілки, але перевірка цього коміту червона."
        : "Звідси не поїде нічого: усе написане лишається в гілці, а люди далі бачать стару збірку.",
      head,
      "",
      "<i>Лагодити треба код. Найчастіша причина — лок не збігається з package.json: тоді встановлення падає ще до тестів.</i>",
    ].join("\n");
  }
  return [
    `🛑 <b>Збірка не оновлюється${behind}</b>`,
    "",
    "Спостережені перевірки завершились успішно, але розгортання не забрало збірку.",
    head,
    "",
    "<i>Лагодити треба розгортання, не код: чи не вимкнено автодеплой, чи з тієї гілки він збирає, чи не падає сама збірка.</i>",
  ].join("\n");
}

/** Повідомлення про одужання: без нього не видно, що зупинка скінчилась. */
export function renderPipelineRecovered(facts: PipelineFacts): string {
  return [
    "✅ <b>Конвеєр поїхав</b>",
    "",
    `Збірка відповідає верхівці гілки: <code>${SHORT(facts.headSha)}</code>.`,
  ].join("\n");
}

/**
 * Чи казати про це власнику зараз.
 *
 * Стан порівнюється зі станом, а не з часом: поки нічого не змінилось, повторне
 * повідомлення нічого не додає, а привчає його гортати. Але ПЕРЕХІД — і в
 * поломку, і з поломки — сказати треба обовʼязково, інакше власник не дізнається
 * ні що зламалось, ні що полагодилось.
 *
 * `pending` та `unknown` не будять нікого і не закривають стару тривогу:
 * ще немає підтвердженого результату, тож не можна оголошувати одужання.
 */
export function pipelineNotice(
  level: PipelineLevel,
  lastNotified: PipelineLevel | null,
): "alert" | "recovered" | null {
  if (level === "unknown" || level === "pending") return null;
  if (level === lastNotified) return null;
  if (level === "ok") {
    // Одужання варте слова лише після справжньої поломки.
    return lastNotified === "ci-broken" || lastNotified === "deploy-stuck" ? "recovered" : null;
  }
  return "alert";
}
