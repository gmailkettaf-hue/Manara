import { describe, expect, it } from "vitest";
import { env } from "cloudflare:test";

describe("foundation D1 migrations", () => {
  it("creates the outbox, inbox, DLQ and idempotency tables", async () => {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (?, ?, ?, ?) ORDER BY name",
    ).bind("_outbox", "_inbox", "_outbox_dlq", "_idempotency").all<{ name: string }>();

    expect(result.results.map(row => row.name)).toEqual([
      "_idempotency",
      "_inbox",
      "_outbox",
      "_outbox_dlq",
    ]);
  });

  it("creates all Accounts-owned tables", async () => {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (?, ?, ?, ?, ?, ?, ?) ORDER BY name",
    ).bind("users", "user_credentials", "sessions", "user_roles", "verification_tokens", "login_attempts", "user_blocks").all<{ name: string }>();
    expect(result.results.map(row => row.name)).toEqual([
      "login_attempts",
      "sessions",
      "user_blocks",
      "user_credentials",
      "user_roles",
      "users",
      "verification_tokens",
    ]);
  });

  it("creates and seeds the bilingual Catalog tables and FTS5 index", async () => {
    const categories = await env.DB.prepare("SELECT COUNT(*) AS total FROM service_categories")
      .first<{ total: number }>();
    const items = await env.DB.prepare("SELECT COUNT(*) AS total FROM service_items")
      .first<{ total: number }>();
    const fts = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'catalog_search_fts'",
    ).first<{ name: string }>();
    expect(categories?.total).toBe(12);
    expect(items?.total).toBe(24);
    expect(fts?.name).toBe("catalog_search_fts");
  });

  it("enforces valid outbox and inbox states", async () => {
    await expect(env.DB.prepare(
      "INSERT INTO _outbox (id, aggregate_id, aggregate_type, event_type, partition_key, payload, created_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind("bad-status", "a1", "User", "Test.Event", "a1", "{}", Date.now(), "unknown").run()).rejects.toThrow();
  });
});
