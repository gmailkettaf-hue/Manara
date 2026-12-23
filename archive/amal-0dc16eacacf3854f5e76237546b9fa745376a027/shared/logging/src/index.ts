type LogContext = Record<string, unknown>;
const SENSITIVE_KEY = /password|token|authorization|secret|phone|email|credential|cookie|address|birthdate|(^|[_-])ip($|[_-])/i;

function sanitize(value: unknown, seen: WeakSet<object>): unknown {
  if (value && typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    if (Array.isArray(value)) {
      const safe = value.map(item => sanitize(item, seen));
      seen.delete(value);
      return safe;
    }
    const safe = Object.fromEntries(Object.entries(value).map(([key, nested]) => [
      key,
      SENSITIVE_KEY.test(key) ? "[REDACTED]" : sanitize(nested, seen),
    ]));
    seen.delete(value);
    return safe;
  }
  return value;
}

export function redact(context: LogContext): LogContext {
  return sanitize(context, new WeakSet()) as LogContext;
}

function write(level: "info" | "warn" | "error", message: string, context: LogContext): void {
  const record = JSON.stringify({ level, message, ...redact(context) });
  if (level === "error") console.error(record);
  else if (level === "warn") console.warn(record);
  else console.log(record);
}

export const logger = {
  info: (message: string, context: LogContext = {}) => write("info", message, context),
  warn: (message: string, context: LogContext = {}) => write("warn", message, context),
  error: (message: string, context: LogContext = {}) => write("error", message, context),
};
