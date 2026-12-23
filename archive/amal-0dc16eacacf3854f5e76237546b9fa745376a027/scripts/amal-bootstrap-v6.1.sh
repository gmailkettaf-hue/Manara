#!/usr/bin/env bash
set -Eeuo pipefail

# AMAL v6.1 safe foundation bootstrap
# Run from repository root. Existing files are never overwritten.

ROOT="$(pwd)"
CREATED=()
log() { printf '\n[AMAL] %s\n' "$*"; }
fail() { printf '[AMAL][ERROR] %s\n' "$*" >&2; exit 1; }

[[ -f "$ROOT/CONSTITUTION.md" ]] || fail "CONSTITUTION.md is missing; run from repository root."
grep -q 'AMAL' "$ROOT/CONSTITUTION.md" || fail "Invalid constitution file."

write_file() {
  local path="$1"
  local content="$2"
  if [[ -e "$ROOT/$path" ]]; then
    log "SKIP existing: $path"
    return 0
  fi
  mkdir -p "$(dirname "$ROOT/$path")"
  printf '%s\n' "$content" > "$ROOT/$path"
  CREATED+=("$path")
  log "CREATE $path"
}

log "Creating monorepo directories..."
for dir in apps/backend/src apps/backend/migrations apps/customer/src apps/artisan/src apps/admin/src shared/schemas/src shared/errors/src shared/logging/src shared/auth/src shared/events/src shared/ui/src scripts docs/decisions .github/workflows; do
  mkdir -p "$dir"
done

write_file "package.json" '{
  "name": "amal-platform",
  "version": "0.1.0",
  "private": true,
  "packageManager": "pnpm@9.15.0",
  "scripts": {
    "dev:backend": "pnpm --filter @amal/backend dev",
    "dev:customer": "pnpm --filter @amal/customer dev",
    "dev:artisan": "pnpm --filter @amal/artisan dev",
    "dev:admin": "pnpm --filter @amal/admin dev",
    "test": "pnpm -r --if-present test",
    "lint": "eslint .",
    "format": "prettier --write .",
    "typecheck": "tsc -b",
    "build": "pnpm -r --if-present build"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "eslint": "^9.17.0",
    "prettier": "^3.4.2",
    "typescript": "^5.5.4"
  }
}'

write_file "pnpm-workspace.yaml" 'packages:
  - "apps/*"
  - "shared/*"'

write_file "tsconfig.base.json" '{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  }
}'

write_file ".gitignore" 'node_modules/
.pnpm-store/
.wrangler/
.dev.vars
.env
.env.*
coverage/
dist/
*.log'

write_file "apps/backend/package.json" '{
  "name": "@amal/backend",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": { "dev": "wrangler dev", "typecheck": "tsc --noEmit" },
  "dependencies": { "hono": "^4.5.0", "zod": "^3.23.0", "ulid": "^3.0.0" },
  "devDependencies": { "@cloudflare/workers-types": "latest", "wrangler": "^3.80.0", "typescript": "^5.5.0" }
}'

write_file "apps/backend/tsconfig.json" '{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": ["@cloudflare/workers-types"], "noEmit": true },
  "include": ["src/**/*.ts"]
}'

write_file "apps/backend/wrangler.toml" 'name = "amal-backend"
main = "src/index.ts"
compatibility_date = "2024-12-01"

[vars]
APP_ENV = "dev"

[[d1_databases]]
binding = "DB"
database_name = "amal-dev"
database_id = "REPLACE_WITH_D1_DATABASE_ID"
migrations_dir = "migrations"

[triggers]
crons = ["*/5 * * * *"]'

write_file "apps/backend/src/index.ts" 'import { Hono } from "hono";

type Bindings = { DB: D1Database; APP_ENV: string };
const app = new Hono<{ Bindings: Bindings }>();

app.get("/health", (c) => c.json({ ok: true, service: "amal-backend" }));
app.get("/api/v1", (c) => c.json({ name: "AMAL API", version: "v1" }));

export default app;'

write_file "apps/backend/migrations/0001_foundation.sql" '-- AMAL MVP-FOUNDATION v1.2
CREATE TABLE IF NOT EXISTS _outbox (
  id TEXT PRIMARY KEY,
  aggregate_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  partition_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  metadata TEXT,
  created_at INTEGER NOT NULL,
  published_at INTEGER,
  status TEXT NOT NULL DEFAULT ''pending'' CHECK (status IN (''pending'', ''published'', ''failed'')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending
  ON _outbox(partition_key, created_at) WHERE status = ''pending'';
CREATE INDEX IF NOT EXISTS idx_outbox_retention
  ON _outbox(status, published_at) WHERE status != ''pending'';

CREATE TABLE IF NOT EXISTS _inbox (
  id TEXT PRIMARY KEY,
  source_module TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT ''pending'' CHECK (status IN (''pending'', ''processed'', ''failed'')),
  processed_at INTEGER,
  error_message TEXT,
  CHECK ((status = ''pending'' AND processed_at IS NULL) OR
         (status != ''pending'' AND processed_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS _outbox_dlq (
  id TEXT PRIMARY KEY,
  aggregate_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload TEXT NOT NULL,
  metadata TEXT,
  created_at INTEGER NOT NULL,
  failed_at INTEGER NOT NULL,
  error_message TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 6
);'

write_file "apps/backend/migrations/0002_idempotency.sql" '-- AMAL idempotency storage; expiration cleanup is scheduled maintenance.
CREATE TABLE IF NOT EXISTS _idempotency (
  key TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  response TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_idem_expiry ON _idempotency(expires_at);'

write_file "shared/errors/package.json" '{
  "name": "@amal/errors",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" }
}'

write_file "shared/errors/src/index.ts" 'export class AppError extends Error {
  constructor(message: string, public readonly code: string, public readonly status = 400) {
    super(message);
    this.name = "AppError";
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") { super(message, "UNAUTHORIZED", 401); }
}
export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") { super(message, "FORBIDDEN", 403); }
}
export class NotFoundError extends AppError {
  constructor(message = "Not found") { super(message, "NOT_FOUND", 404); }
}'

write_file "shared/auth/package.json" '{
  "name": "@amal/auth",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" }
}'

write_file "shared/auth/src/index.ts" 'export interface AuthContext {
  userId: string;
  roles: string[];
}
export interface Middleware {
  (context: unknown, next: () => Promise<void>): Promise<void>;
}
export interface AuthGuard {
  requireAuth(): Middleware;
  requireRole(roles: string[]): Middleware;
  requirePermission(permission: string): Middleware;
}
let implementation: AuthGuard | null = null;
export function registerAuth(guard: AuthGuard): void {
  if (implementation && implementation !== guard) throw new Error("Auth implementation is already registered");
  implementation = guard;
}
export function getAuth(): AuthGuard {
  if (!implementation) throw new Error("Auth implementation not registered");
  return implementation;
}'

write_file "shared/logging/package.json" '{
  "name": "@amal/logging",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" }
}'

write_file "shared/logging/src/index.ts" 'type LogContext = Record<string, unknown>;
const SENSITIVE_KEYS = /password|token|authorization|secret|phone|email/i;
function redact(context: LogContext): LogContext {
  return Object.fromEntries(Object.entries(context).map(([key, value]) => [
    key, SENSITIVE_KEYS.test(key) ? "[REDACTED]" : value
  ]));
}
export const logger = {
  info(message: string, context: LogContext = {}) {
    console.log(JSON.stringify({ level: "info", message, ...redact(context) }));
  },
  warn(message: string, context: LogContext = {}) {
    console.warn(JSON.stringify({ level: "warn", message, ...redact(context) }));
  },
  error(message: string, context: LogContext = {}) {
    console.error(JSON.stringify({ level: "error", message, ...redact(context) }));
  }
};'

write_file "shared/events/package.json" '{
  "name": "@amal/events",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" }
}'

write_file "shared/events/src/index.ts" 'export interface OutboxEvent {
  id: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  schemaVersion: number;
  partitionKey: string;
  payload: unknown;
  createdAt: number;
}
/** Returns a prepared statement; caller must compose it into D1Database.batch(). */
export function publishOutbox(db: D1Database, event: OutboxEvent): D1PreparedStatement {
  return db.prepare(
    "INSERT INTO _outbox (id, aggregate_id, aggregate_type, event_type, schema_version, partition_key, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(event.id, event.aggregateId, event.aggregateType, event.eventType,
    event.schemaVersion, event.partitionKey, JSON.stringify(event.payload), event.createdAt);
}'

write_file "docs/api-conventions.md" '# AMAL API Conventions

- Base path: /api/v1.
- Pagination is cursor-based; response shape: items and next_cursor.
- Sensitive mutations in Quotes and Services require Idempotency-Key (ULID), retained for 24 hours.
- Error responses use the constitution RFC 7807-style envelope.
- Validate all input with shared Zod schemas.
'

write_file "docs/module-template.md" '# AMAL Module Template

Every module must document:
1. Purpose and ownership
2. Owned database tables
3. Public API exports
4. Commands and queries
5. Domain events
6. Dependencies and allowed cross-module calls
7. Test plan and Definition of Done

Implementation order: module.md, schema, repositories, services, handlers, tests.
'

write_file "scripts/table-ownership.json" '{
  "_outbox": "shared",
  "_inbox": "shared",
  "_outbox_dlq": "shared",
  "_idempotency": "shared",
  "users": "accounts",
  "user_credentials": "accounts",
  "sessions": "accounts",
  "user_roles": "accounts",
  "verification_tokens": "accounts",
  "login_attempts": "accounts",
  "user_blocks": "accounts",
  "service_categories": "catalog",
  "service_items": "catalog",
  "customer_profiles": "customers",
  "customer_addresses": "customers",
  "artisan_profiles": "artisans",
  "artisan_service_offerings": "artisans",
  "service_requests": "requests",
  "quotes": "quotes",
  "service_orders": "services",
  "reviews": "reviews",
  "conversations": "messaging",
  "messages": "messaging",
  "conversation_mutes": "messaging",
  "notifications": "notifications",
  "admin_actions_log": "admin",
  "moderation_queue": "admin",
  "feature_flags": "admin"
}'

write_file "README.md" '# AMAL Platform

AMAL is a modular-monolith marketplace for services and artisans, initially targeting Sétif, Algeria.

Read CONSTITUTION.md before implementation.

Run bash scripts/amal-bootstrap-v6.1.sh from the repository root. The script creates missing files only.

Current repository contents are a foundation scaffold, not a complete MVP. Business modules, production authentication, full event consumers, architecture enforcement, tests, and deployment configuration remain to be implemented and verified.
'

log "Bootstrap file creation finished."
printf '\nNew files created: %s\n' "${#CREATED[@]}"
printf '%s\n' "${CREATED[@]}"
printf '\nNext: review generated files, set the D1 database_id, resolve ADR-001 and ADR-002 before Accounts authentication, then implement modules in constitution order. Do not deploy until CI and tests pass.\n"
