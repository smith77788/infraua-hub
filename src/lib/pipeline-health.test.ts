import { describe, expect, it } from "bun:test";

import {
  DEPLOY_GRACE_MS,
  assessPipeline,
  pipelineLine,
  pipelineNotice,
  renderPipelineAlert,
  renderPipelineRecovered,
  type PipelineFacts,
  ciConclusionOf,
  ciConclusionFromEnvelope,
} from "./pipeline-health";

const NOW = Date.UTC(2026, 8, 16, 12, 0, 0);
const facts = (over: Partial<PipelineFacts> = {}): PipelineFacts => ({
  deployedSha: "aaaaaaa",
  headSha: "aaaaaaa",
  headAt: NOW - 60_000,
  ci: "success",
  ...over,
});

describe("assessPipeline", () => {
  it("збірка дорівнює верхівці — усе гаразд", () => {
    expect(assessPipeline(facts(), NOW).level).toBe("ok");
  });

  it("червона перевірка — це поломка коду, і вона головніша за відставання", () => {
    /*
     * Червона перевірка пояснює відставання повністю. Назвати обидва стани
     * означало б дати дві різні інструкції на одну причину.
     */
    const a = assessPipeline(facts({ headSha: "bbbbbbb", ci: "failure" }), NOW);
    expect(a.level).toBe("ci-broken");
  });

  it("свіже відставання — ще не поломка: деплой триває хвилини", () => {
    const a = assessPipeline(facts({ headSha: "bbbbbbb", headAt: NOW - 60_000 }), NOW);
    expect(a.level).toBe("pending");
    expect(pipelineNotice(a.level, "deploy-stuck")).toBeNull();
  });

  it("відставання, яке пережило запас часу, — зупинка конвеєра", () => {
    const a = assessPipeline(
      facts({ headSha: "bbbbbbb", headAt: NOW - DEPLOY_GRACE_MS - 1000 }),
      NOW,
    );
    expect(a.level).toBe("deploy-stuck");
    expect(a.behindMs).toBeGreaterThan(DEPLOY_GRACE_MS);
  });

  it("очікувана перевірка не вважається поломкою", () => {
    // «Ще йде» — не «впала». Інакше кожен пуш піднімав би тривогу.
    const a = assessPipeline(
      facts({ headSha: "bbbbbbb", ci: "pending", headAt: NOW - 60_000 }),
      NOW,
    );
    expect(a.level).toBe("pending");
    expect(pipelineNotice(a.level, "ci-broken")).toBeNull();
  });

  it("без свого коміту судити нема з чим", () => {
    expect(assessPipeline(facts({ deployedSha: null }), NOW).level).toBe("unknown");
  });

  it("без верхівки гілки теж — це не «усе гаразд»", () => {
    /*
     * Саме таке «гаразд», видане наосліп, і коштувало доби: система мовчала,
     * бо їй не було чого сказати, а виглядало це як справність.
     */
    expect(assessPipeline(facts({ headSha: null }), NOW).level).toBe("unknown");
  });

  it("відставання без відмітки часу — невідомо, а не поломка", () => {
    const a = assessPipeline(facts({ headSha: "bbbbbbb", headAt: null }), NOW);
    expect(a.level).toBe("unknown");
  });
});

describe("confirmed pipeline receipts", () => {
  it("fresh lag cannot emit a recovery claiming the SHAs match", () => {
    const f = facts({ headSha: "bbbbbbb", headAt: NOW - 60_000 });
    const a = assessPipeline(f, NOW);
    expect(pipelineNotice(a.level, "ci-broken")).toBeNull();
    expect(pipelineNotice(a.level, "deploy-stuck")).toBeNull();
    expect(pipelineLine(a, f)).not.toBeNull();
  });

  it("old lag with unknown CI cannot attribute the failure to deployment", () => {
    const f = facts({ headSha: "bbbbbbb", headAt: NOW - DEPLOY_GRACE_MS - 1000, ci: "unknown" });
    const a = assessPipeline(f, NOW);
    expect(a.level).toBe("unknown");
    expect(pipelineNotice(a.level, null)).toBeNull();
    expect(pipelineNotice(a.level, "deploy-stuck")).toBeNull();
  });

  it("old lag with pending CI cannot attribute the failure to deployment", () => {
    const f = facts({ headSha: "bbbbbbb", headAt: NOW - DEPLOY_GRACE_MS - 1000, ci: "pending" });
    const a = assessPipeline(f, NOW);
    expect(a.level).toBe("pending");
    expect(pipelineNotice(a.level, "ci-broken")).toBeNull();
  });

  it("matching SHAs alone cannot certify a recovery with unconfirmed CI", () => {
    for (const ci of ["pending", "unknown"] as const) {
      const a = assessPipeline(facts({ ci }), NOW);
      expect(a.level).toBe(ci);
      expect(pipelineNotice(a.level, "ci-broken")).toBeNull();
      expect(pipelineNotice(a.level, "deploy-stuck")).toBeNull();
    }
  });

  it("retains the last notified problem until exact equality and green CI", () => {
    let last: "ci-broken" | "deploy-stuck" | "ok" = "deploy-stuck";
    const observed = [
      facts({ headSha: "bbbbbbb", ci: "pending" }),
      facts({ headSha: "bbbbbbb", ci: "unknown" }),
      facts({ headSha: "bbbbbbb", ci: "success" }),
    ];
    for (const f of observed) {
      const a = assessPipeline(f, NOW);
      const notice = pipelineNotice(a.level, last);
      expect(notice).toBeNull();
      // The production caller writes its marker only after a non-null notice.
      if (notice && a.level === "ok") last = "ok";
    }
    expect(last).toBe("deploy-stuck");
    const confirmed = facts({ deployedSha: "bbbbbbb", headSha: "bbbbbbb", ci: "success" });
    const a = assessPipeline(confirmed, NOW);
    expect(a.level).toBe("ok");
    expect(pipelineNotice(a.level, last)).toBe("recovered");
    expect(renderPipelineRecovered(confirmed)).toContain("bbbbbbb");
    expect(pipelineNotice("ok", "ok")).toBeNull();
  });

  it("confirmed exact failed CI remains actionable even if SHAs match", () => {
    const f = facts({ ci: "failure" });
    const a = assessPipeline(f, NOW);
    expect(a.level).toBe("ci-broken");
    expect(pipelineNotice(a.level, null)).toBe("alert");
    expect(renderPipelineAlert(a, f)).not.toContain("стару збірку");
    expect(a.reason).toContain("збірка відповідає");
    expect(a.reason).not.toContain("не поїде");
    expect(a.behindMs).toBe(0);
    expect(pipelineLine(a, f)).toContain("Перевірка збірки червона");
    expect(pipelineLine(a, f)).not.toContain("Код не доїжджає");
  });
});

describe("pipelineNotice", () => {
  it("перехід у поломку — кажемо", () => {
    expect(pipelineNotice("ci-broken", null)).toBe("alert");
    expect(pipelineNotice("deploy-stuck", "ok")).toBe("alert");
  });

  it("той самий стан удруге — мовчимо", () => {
    // Повтор нічого не додає, а привчає гортати повідомлення.
    expect(pipelineNotice("ci-broken", "ci-broken")).toBeNull();
  });

  it("зміна різновиду поломки — кажемо: дії різні", () => {
    expect(pipelineNotice("deploy-stuck", "ci-broken")).toBe("alert");
  });

  it("одужання після поломки — кажемо", () => {
    expect(pipelineNotice("ok", "ci-broken")).toBe("recovered");
  });

  it("«гаразд» після «гаразд» — не привід писати", () => {
    expect(pipelineNotice("ok", "ok")).toBeNull();
    expect(pipelineNotice("ok", null)).toBeNull();
  });

  it("«невідомо» не будить нікого", () => {
    // Це майже завжди мережа; будити на кожен збій — знецінити всі повідомлення.
    expect(pipelineNotice("unknown", "ok")).toBeNull();
    expect(pipelineNotice("unknown", "ci-broken")).toBeNull();
  });
});

describe("тексти", () => {
  it("рядок у /stats мовчить, коли все гаразд", () => {
    expect(pipelineLine(assessPipeline(facts(), NOW), facts())).toBeNull();
  });

  it("рядок у /stats називає обидва коміти", () => {
    const f = facts({ headSha: "bbbbbbb", ci: "failure" });
    const t = pipelineLine(assessPipeline(f, NOW), f)!;
    expect(t).toContain("aaaaaaa");
    expect(t).toContain("bbbbbbb");
  });

  it("червона перевірка веде лагодити КОД", () => {
    const f = facts({ headSha: "bbbbbbb", ci: "failure" });
    const t = renderPipelineAlert(assessPipeline(f, NOW), f);
    expect(t).toContain("Лагодити треба код");
    expect(t).toContain("лок не збігається");
  });

  it("застряглий деплой веде лагодити РОЗГОРТАННЯ — це протилежна дія", () => {
    const f = facts({ headSha: "bbbbbbb", headAt: NOW - DEPLOY_GRACE_MS - 1000 });
    const t = renderPipelineAlert(assessPipeline(f, NOW), f);
    expect(t).toContain("Лагодити треба розгортання");
    expect(t).not.toContain("Лагодити треба код");
  });

  it("одужання називає коміт, на якому зійшлись", () => {
    expect(renderPipelineRecovered(facts())).toContain("aaaaaaa");
  });

  it("час відставання читається людиною", () => {
    const f = facts({ headSha: "bbbbbbb", headAt: NOW - 26 * 60 * 60 * 1000 });
    expect(renderPipelineAlert(assessPipeline(f, NOW), f)).toContain("1 д 2 год");
  });
});

describe("ciConclusionOf — перевірка коду, а не доставки", () => {
  // Дослівно check-runs коміту b2c7057 (22.10): впав лише деплой платформи —
  // «Invalid RAILWAY_TOKEN». Сторож сказав «Перевірка червона… лагодити треба
  // код», хоча код був зелений.
  const B2C7057 = [
    { name: "check", status: "completed", conclusion: "success" },
    { name: "deploy", status: "completed", conclusion: "failure" },
    { name: "backend", status: "completed", conclusion: "success" },
  ];

  it("впалий деплой — не червоний код", () => {
    expect(ciConclusionOf(B2C7057)).toBe("success");
  });

  it("впала сама перевірка — червоно, як і було", () => {
    expect(
      ciConclusionOf([
        ...B2C7057.slice(1),
        { name: "check", status: "completed", conclusion: "failure" },
      ]),
    ).toBe("failure");
  });

  it("a successful code check cannot certify another cancelled, skipped or unknown check", () => {
    for (const conclusion of [
      "cancelled",
      "skipped",
      "neutral",
      "stale",
      "action_required",
      null,
    ]) {
      expect(
        ciConclusionOf([B2C7057[0]!, { name: "backend", status: "completed", conclusion }]),
      ).toBe("unknown");
    }
  });

  it("a missing code check name or status cannot certify success", () => {
    expect(ciConclusionOf([{ status: "completed", conclusion: "success" }])).toBe("unknown");
    expect(ciConclusionOf([B2C7057[0]!, { name: "backend" }])).toBe("unknown");
  });

  it("known code failure dominates an incomplete or cancelled run", () => {
    expect(
      ciConclusionOf([
        B2C7057[0]!,
        { name: "backend", status: "completed", conclusion: "failure" },
        { name: "other", status: "completed", conclusion: "cancelled" },
      ]),
    ).toBe("failure");
    expect(
      ciConclusionOf([B2C7057[0]!, { name: "backend", status: "in_progress", conclusion: null }]),
    ).toBe("pending");
  });

  it("лише деплой і нічого більше — не знаємо, а не «гаразд»", () => {
    expect(ciConclusionOf([B2C7057[1]!])).toBe("unknown");
  });
});

describe("complete GitHub check-run envelope", () => {
  const success = { name: "check", status: "completed", conclusion: "success" };
  const failure = { name: "backend", status: "completed", conclusion: "failure" };
  const timeout = { ...failure, conclusion: "timed_out" };
  const deployFailure = { ...failure, name: "deploy" };

  it("missing or mismatching count cannot certify success", () => {
    for (const total_count of [undefined, 0, 2, "1", -1, 1.5, NaN]) {
      expect(ciConclusionFromEnvelope({ total_count, check_runs: [success] })).toBe("unknown");
    }
    const page = Array.from({ length: 30 }, (_, i) => ({ ...success, name: `code-${i}` }));
    expect(ciConclusionFromEnvelope({ total_count: 31, check_runs: page })).toBe("unknown");
  });

  it("partial success never authorizes recovery or deploy attribution", () => {
    const ci = ciConclusionFromEnvelope({ total_count: 2, check_runs: [success] });
    const equal = assessPipeline(facts({ ci }), NOW);
    expect(equal.level).toBe("unknown");
    expect(pipelineNotice(equal.level, "ci-broken")).toBeNull();
    const lag = assessPipeline(
      facts({ ci, headSha: "bbbbbbb", headAt: NOW - DEPLOY_GRACE_MS - 1 }),
      NOW,
    );
    expect(lag.level).toBe("unknown");
    expect(pipelineNotice(lag.level, "deploy-stuck")).toBeNull();
  });

  it("confirmed observed failure or timeout remains red even in an incomplete envelope", () => {
    for (const run of [failure, timeout]) {
      for (const total_count of [undefined, 3, "2"]) {
        expect(ciConclusionFromEnvelope({ total_count, check_runs: [success, run] })).toBe(
          "failure",
        );
      }
      expect(ciConclusionFromEnvelope({ total_count: 4, check_runs: [run, null] })).toBe("failure");
    }
    expect(ciConclusionFromEnvelope({ total_count: 3, check_runs: [success, deployFailure] })).toBe(
      "unknown",
    );
  });

  it("complete valid code-check receipts still certify the observed result", () => {
    expect(ciConclusionFromEnvelope({ total_count: 2, check_runs: [success, deployFailure] })).toBe(
      "success",
    );
    expect(ciConclusionFromEnvelope({ total_count: 1, check_runs: [failure] })).toBe("failure");
    expect(
      ciConclusionFromEnvelope({
        total_count: 1,
        check_runs: [{ ...success, status: "in_progress", conclusion: null }],
      }),
    ).toBe("pending");
    expect(
      ciConclusionFromEnvelope({
        total_count: 1,
        check_runs: [{ ...success, conclusion: "cancelled" }],
      }),
    ).toBe("unknown");
    expect(ciConclusionFromEnvelope({ total_count: 0, check_runs: [] })).toBe("unknown");
  });

  it("malformed envelopes or entries fail closed without treating an uncompleted failure as observed", () => {
    for (const raw of [
      null,
      [],
      {},
      { total_count: 1, check_runs: null },
      { total_count: 1, check_runs: {} },
    ]) {
      expect(ciConclusionFromEnvelope(raw)).toBe("unknown");
    }
    for (const entry of [
      null,
      {},
      { ...success, name: 42 },
      { ...success, status: null },
      { ...success, conclusion: 42 },
      { ...failure, status: "in_progress" },
    ]) {
      expect(ciConclusionFromEnvelope({ total_count: 2, check_runs: [success, entry] })).toBe(
        "unknown",
      );
    }
  });
});
