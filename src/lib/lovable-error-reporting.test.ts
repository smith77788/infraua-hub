import { describe, expect, it } from "bun:test";
import { reportLovableError } from "./lovable-error-reporting";

const PRIVATE = "SYNTHETIC_PRIVATE_DIAGNOSTIC_1615";
const expectedOptions = {
  mechanism: "react_error_boundary",
  handled: false,
  severity: "error",
};

function capture(pathname: string, run: () => void) {
  const events: { error: unknown; context: unknown; options: unknown }[] = [];
  const preview: unknown[] = [];
  const prior = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: { pathname },
      __lovableEvents: {
        captureException(error: unknown, context: unknown, options: unknown) {
          events.push({ error, context, options });
        },
      },
      __lovableReportRuntimeError(payload: unknown) {
        preview.push(payload);
      },
    },
  });
  try {
    run();
  } finally {
    if (prior) Object.defineProperty(globalThis, "window", prior);
    else Reflect.deleteProperty(globalThis, "window");
  }
  return { events, preview };
}

function assertSafe(result: ReturnType<typeof capture>, message: string, route: string) {
  const { events, preview } = result;
  expect(events).toHaveLength(1);
  expect(preview).toHaveLength(1);
  const event = events[0]!;
  expect(event.error).toBeInstanceOf(Error);
  const error = event.error as Error;
  expect(error.message).toBe(message);
  expect(error.stack).toBeUndefined();
  expect(error.cause).toBeUndefined();
  expect(event.context).toEqual({
    source: "react_error_boundary",
    route,
    boundary: "tanstack_root_error_component",
  });
  expect(event.options).toEqual(expectedOptions);
  expect(preview[0]).toEqual({ message, filename: route });
}

describe("root error telemetry privacy projection", () => {
  it("keeps the error category but not raw error, cause, stack, path, or context", () => {
    const error = new TypeError(PRIVATE, { cause: new Error(PRIVATE + "-cause") });
    error.stack = PRIVATE + "-stack";
    const result = capture("/private/" + PRIVATE, () =>
      reportLovableError(error, {
        source: PRIVATE,
        route: PRIVATE,
        boundary: PRIVATE,
        extra: { secret: PRIVATE },
      }),
    );
    assertSafe(result, "TypeError", "other");
    expect(result.events[0]!.error).not.toBe(error);
  });

  it("retains a validated response status and never reads response URL or body", () => {
    const response = new Response(null, { status: 503 });
    let urlReads = 0;
    Object.defineProperty(response, "url", {
      get() {
        urlReads++;
        return "https://fixture.invalid/" + PRIVATE;
      },
    });
    assertSafe(
      capture("/about", () => reportLovableError(response)),
      "HTTP response 503",
      "about",
    );
    expect(urlReads).toBe(0);
    expect(response.bodyUsed).toBe(false);
  });

  it("ignores arbitrary context getters and thrown-value coercions", () => {
    let reads = 0;
    const context = {
      get privateField() {
        reads++;
        return PRIVATE;
      },
    };
    const value = {
      toString() {
        reads++;
        throw new Error(PRIVATE);
      },
    };
    assertSafe(
      capture("/", () => reportLovableError(value, context)),
      "Unknown error",
      "home",
    );
    expect(reads).toBe(0);
  });

  it("uses only fixed route labels and fixed error categories", () => {
    for (const [path, label] of [
      ["/", "home"],
      ["/about", "about"],
      ["/brief", "brief"],
      ["/about/" + PRIVATE, "other"],
      ["/%2f" + PRIVATE, "other"],
    ] as const) {
      assertSafe(
        capture(path, () => reportLovableError(PRIVATE)),
        "Unknown error",
        label,
      );
    }
    assertSafe(
      capture("/", () => reportLovableError(new SyntaxError(PRIVATE))),
      "SyntaxError",
      "home",
    );
    assertSafe(
      capture("/", () => reportLovableError(new Error(PRIVATE))),
      "Error",
      "home",
    );
  });

  it("rejects a forged HTTP status accessor and does not expose it", () => {
    const response = new Response(null, { status: 204 });
    let reads = 0;
    Object.defineProperty(response, "status", {
      get() {
        reads++;
        return PRIVATE;
      },
    });
    assertSafe(
      capture("/", () => reportLovableError(response)),
      "HTTP response 204",
      "home",
    );
    expect(reads).toBe(0);
  });

  it("is harmless when the preview hooks are absent", () => {
    const prior = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { location: { pathname: "/" } },
    });
    try {
      expect(() => reportLovableError(new Error(PRIVATE))).not.toThrow();
    } finally {
      if (prior) Object.defineProperty(globalThis, "window", prior);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });
});
