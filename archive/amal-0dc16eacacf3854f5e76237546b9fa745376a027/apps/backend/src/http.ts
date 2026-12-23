import type { MiddlewareHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { AppError } from "@amal/errors";
import type { AppEnv } from "./types";
import { BadRequestError, ValidationError } from "@amal/errors";
import type { ZodTypeAny } from "zod";

const DEV_ORIGINS = new Set([
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
]);

export const securityHeaders: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  if (c.req.url.startsWith("https://")) c.header("Strict-Transport-Security", "max-age=31536000");
  const dev = c.env.APP_ENV === "dev";
  c.header("Content-Security-Policy", dev
    ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' ws: wss: https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    : "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
};

export const corsWhitelist: MiddlewareHandler<AppEnv> = async (c, next) => {
  const origin = c.req.header("Origin");
  const configured = (c.env.CORS_ALLOWED_ORIGINS ?? "").split(",").map(v => v.trim()).filter(Boolean);
  const allowed = c.env.APP_ENV === "dev" ? new Set([...DEV_ORIGINS, ...configured]) : new Set(configured);

  if (origin && allowed.has(origin)) {
    c.header("Access-Control-Allow-Origin", origin);
    c.header("Vary", "Origin");
    c.header("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key, MCP-Protocol-Version");
    c.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  }
  if (c.req.method === "OPTIONS") {
    if (origin && !allowed.has(origin)) return c.body(null, 403);
    return c.body(null, 204);
  }
  await next();
};

export function installErrorHandler(app: import("hono").Hono<AppEnv>): void {
  app.onError((error, c) => {
    const appError = error instanceof AppError ? error : null;
    const status = (appError?.status ?? 500) as ContentfulStatusCode;
    return c.json({
      type: `https://amal.dz/errors/${appError?.code.toLowerCase() ?? "internal"}`,
      title: appError?.message ?? "Internal Server Error",
      status,
      detail: appError?.message ?? "An unexpected error occurred",
      instance: c.req.path,
      ...(appError?.errors.length ? { errors: appError.errors } : {}),
      trace_id: crypto.randomUUID(),
    }, status);
  });
}

export function validateInput(
  schema: ZodTypeAny,
  target: "json" | "none" | "query" = "json",
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    let input: unknown = {};
    if (target === "json") {
      try {
        input = await c.req.json();
      } catch {
        throw new BadRequestError("Malformed JSON body");
      }
    } else if (target === "query") {
      input = c.req.query();
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues.map(issue => ({
        field: issue.path.join("."),
        code: issue.code,
      })));
    }
    c.set("validatedInput", parsed.data);
    await next();
  };
}
