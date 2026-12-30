type LovableErrorOptions = {
  mechanism?: "manual" | "onerror" | "unhandledrejection" | "react_error_boundary";
  handled?: boolean;
  severity?: "error" | "warning" | "info";
};

type LovableEvents = {
  captureException?: (
    error: unknown,
    context?: Record<string, unknown>,
    options?: LovableErrorOptions,
  ) => void;
};

declare global {
  interface Window {
    __lovableEvents?: LovableEvents;
    __lovableReportRuntimeError?: (payload: {
      message: string;
      stack?: string;
      filename?: string;
    }) => void;
  }
}

// Error messages, causes, stacks and response URLs can contain user input,
// tokens, or private paths. Only fixed categories and validated HTTP status
// reach console or the two existing telemetry hooks.
export function lovableErrorLabel(error: unknown): string {
  try {
    if (typeof Response !== "undefined" && error instanceof Response) {
      const getStatus = Object.getOwnPropertyDescriptor(Response.prototype, "status")?.get;
      const status: unknown = getStatus?.call(error);
      return typeof status === "number" &&
        Number.isInteger(status) &&
        status >= 100 &&
        status <= 599
        ? `HTTP response ${status}`
        : "HTTP response";
    }
    if (error instanceof TypeError) return "TypeError";
    if (error instanceof SyntaxError) return "SyntaxError";
    if (error instanceof ReferenceError) return "ReferenceError";
    if (error instanceof RangeError) return "RangeError";
    if (error instanceof URIError) return "URIError";
    if (error instanceof EvalError) return "EvalError";
    if (error instanceof AggregateError) return "AggregateError";
    if (error instanceof Error) return "Error";
  } catch {
    // An unusual thrown object must not require reading or coercing its fields.
  }
  return "Unknown error";
}

function routeLabel(path: string): string {
  if (path === "/") return "home";
  if (path === "/about") return "about";
  if (path === "/brief") return "brief";
  return "other";
}

export function reportLovableError(error: unknown, _context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const message = lovableErrorLabel(error);
  const route = routeLabel(window.location.pathname);
  // Construct a fresh diagnostic rather than forward the thrown object.
  const safeError = new Error(message);
  delete safeError.stack;
  window.__lovableEvents?.captureException?.(
    safeError,
    {
      source: "react_error_boundary",
      route,
      boundary: "tanstack_root_error_component",
    },
    {
      mechanism: "react_error_boundary",
      handled: false,
      severity: "error",
    },
  );
  // Preview hook receives the same bounded projection, never a stack or URL.
  window.__lovableReportRuntimeError?.({ message, filename: route });
}
