import { afterEach, describe, expect, it } from "bun:test";

import { baseReport, probe } from "./health";

describe("baseReport — версія процесу", () => {
  const saved = process.env["RAILWAY_GIT_COMMIT_SHA"];
  afterEach(() => {
    if (saved === undefined) delete process.env["RAILWAY_GIT_COMMIT_SHA"];
    else process.env["RAILWAY_GIT_COMMIT_SHA"] = saved;
  });

  it("на Railway — короткий коміт, з якого зібрано процес", () => {
    process.env["RAILWAY_GIT_COMMIT_SHA"] = "9396ece0123456789abcdef";
    expect(baseReport().commit).toBe("9396ece");
  });

  it("поза Railway поля немає — не вигадуємо версію", () => {
    delete process.env["RAILWAY_GIT_COMMIT_SHA"];
    expect("commit" in baseReport()).toBe(false);
  });
});

describe("probe — безпечна діагностика недоступності", () => {
  const originalFetch = globalThis.fetch;
  const marker = "SYNTHETIC_PRIVATE_DIAGNOSTIC_MARKER";
  const expectedFailure = {
    source: "synthetic",
    ok: false,
    ms: null,
    detail: "Проба недоступна",
  };
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function useFakeFetch(fake: (url: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
    globalThis.fetch = Object.assign(fake, {
      preconnect() {
        throw new Error("Unexpected preconnect in synthetic test");
      },
    });
  }

  it("не повертає приватний текст Error", async () => {
    useFakeFetch(async () => {
      throw new Error(marker);
    });
    expect(await probe("synthetic", "https://example.invalid")).toEqual(expectedFailure);
  });

  it("не повертає довільний рядок", async () => {
    useFakeFetch(async () => {
      throw marker;
    });
    expect(await probe("synthetic", "https://example.invalid")).toEqual(expectedFailure);
  });

  it("не викликає toString стороннього об'єкта", async () => {
    let calls = 0;
    useFakeFetch(async () => {
      throw {
        toString() {
          calls++;
          throw new Error(marker);
        },
      };
    });
    expect(await probe("synthetic", "https://example.invalid")).toEqual(expectedFailure);
    expect(calls).toBe(0);
  });

  it("таймер скасовує запит, не розкриваючи текст помилки", async () => {
    let aborted = false;
    useFakeFetch(async (_url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          aborted = true;
          reject(new Error(marker));
        });
      });
    });
    expect(await probe("synthetic", "https://example.invalid", undefined, 5)).toEqual({
      ...expectedFailure,
      detail: "Час очікування вичерпано",
    });
    expect(aborted).toBe(true);
  });

  it("помилка читання тіла має ту саму нейтральну відповідь", async () => {
    useFakeFetch(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(new Error(marker));
            },
          }),
        ),
    );
    expect(await probe("synthetic", "https://example.invalid")).toEqual(expectedFailure);
  });

  it("успішна відповідь зберігає всі наявні поля", async () => {
    const body = '{"example":true}';
    useFakeFetch(async () => new Response(body, { status: 200 }));
    const result = await probe("synthetic", "https://example.invalid");
    expect(result).toEqual({
      source: "synthetic",
      ok: true,
      ms: expect.any(Number),
      detail: `${body.length} байт JSON`,
      sample: body,
    });
    expect(result.ms).toBeGreaterThanOrEqual(0);
  });

  it("відповіді HTTP і не-JSON зберігають наявні діагностичні поля", async () => {
    useFakeFetch(async () => new Response("unavailable", { status: 503 }));
    expect(await probe("synthetic", "https://example.invalid")).toEqual({
      source: "synthetic",
      ok: false,
      ms: expect.any(Number),
      detail: "HTTP 503",
    });
    useFakeFetch(async () => new Response("<html>", { status: 200 }));
    expect(await probe("synthetic", "https://example.invalid")).toEqual({
      source: "synthetic",
      ok: false,
      ms: expect.any(Number),
      detail: "HTTP 200, але не JSON — джерело перевантажене",
    });
  });
});
