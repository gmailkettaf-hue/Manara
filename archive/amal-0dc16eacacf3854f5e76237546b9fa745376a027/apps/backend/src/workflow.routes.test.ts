import { beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { app } from "./index";
import type { Env } from "./types";
import { signAccessToken } from "./modules/accounts/services/crypto";
import { consumeOutboxNotifications } from "./modules/notifications";

const workerEnv: Env = { DB: env.DB, APP_ENV: "test", JWT_SECRET: "workers-vitest-test-secret-32-characters-minimum", AUTH_PEPPER: "workers-vitest-test-pepper-32-characters-minimum" };
const customerId = "01ARZ3NDEKTSV4RRFFQ69G5FC1";
const artisanId = "01ARZ3NDEKTSV4RRFFQ69G5FC2";
const adminId = "01ARZ3NDEKTSV4RRFFQ69G5FC3";
const categoryId = "01ARZ3NDEKTSV4RRFFQ69G5F01";

async function token(userId: string, roles: string[]) {
  return (await signAccessToken(userId, roles, workerEnv.JWT_SECRET)).token;
}
function send(path: string, method: string, body: unknown, bearer: string) {
  return app.request(path, { method, headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" }, body: JSON.stringify(body) }, workerEnv);
}
function get(path: string, bearer: string) {
  return app.request(path, { headers: { Authorization: "Bearer " + bearer } }, workerEnv);
}

describe("MVP workflow routes", () => {
  let customerToken = "", artisanToken = "", adminToken = "";
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM notifications"),
      env.DB.prepare("DELETE FROM moderation_queue"),
      env.DB.prepare("DELETE FROM admin_actions_log"),
      env.DB.prepare("DELETE FROM messages"),
      env.DB.prepare("DELETE FROM conversation_mutes"),
      env.DB.prepare("DELETE FROM conversations"),
      env.DB.prepare("DELETE FROM reviews"),
      env.DB.prepare("DELETE FROM service_orders"),
      env.DB.prepare("DELETE FROM quotes"),
      env.DB.prepare("DELETE FROM request_artisans"),
      env.DB.prepare("DELETE FROM service_requests"),
      env.DB.prepare("DELETE FROM artisan_service_offerings"),
      env.DB.prepare("DELETE FROM artisan_profiles"),
      env.DB.prepare("DELETE FROM _outbox"),
      env.DB.prepare("DELETE FROM users WHERE id IN (?,?,?)").bind(customerId, artisanId, adminId),
      env.DB.prepare("INSERT INTO users(id,phone,display_name,status,created_at,updated_at) VALUES(?,?,'Customer','active',1,1)").bind(customerId, "+213550000001"),
      env.DB.prepare("INSERT INTO users(id,phone,display_name,status,created_at,updated_at) VALUES(?,?,'Artisan','active',1,1)").bind(artisanId, "+213550000002"),
      env.DB.prepare("INSERT INTO users(id,phone,display_name,status,created_at,updated_at) VALUES(?,?,'Admin','active',1,1)").bind(adminId, "+213550000003"),
      env.DB.prepare("INSERT INTO artisan_profiles(user_id,display_name,commune,created_at,updated_at) VALUES(?,'Artisan','El Eulma',1,1)").bind(artisanId),
    ]);
    customerToken = await token(customerId, ["customer"]);
    artisanToken = await token(artisanId, ["artisan"]);
    adminToken = await token(adminId, ["admin"]);
  });

  it("runs request, quote, service and review lifecycle", async () => {
    const invalid = await send("/api/v1/requests", "POST", { title: "x" }, customerToken);
    expect(invalid.status).toBe(422);
    const created = await send("/api/v1/requests", "POST", { categoryId, title: "Repair plumbing", description: "Water leak in the kitchen", commune: "El Eulma" }, customerToken);
    expect(created.status).toBe(201);
    const requestId = (await created.json() as { id: string }).id;
    expect((await get("/api/v1/requests/me", customerToken)).status).toBe(200);

    const quote = await send("/api/v1/quotes", "POST", { requestId, amount: 4500, estimatedDays: 2 }, artisanToken);
    expect(quote.status).toBe(201);
    const quoteId = (await quote.json() as { id: string }).id;
    const duplicateQuote = await send("/api/v1/quotes", "POST", { requestId, amount: 4600, estimatedDays: 3 }, artisanToken);
    expect(duplicateQuote.status).toBe(409);
    await consumeOutboxNotifications(env.DB, 100);
    const submittedNotice = await env.DB.prepare("SELECT id FROM notifications WHERE user_id=? AND type='Quotes.Submitted'").bind(customerId).first<{ id: string }>();
    expect(submittedNotice).not.toBeNull();
    const listed = await get("/api/v1/quotes/request/" + requestId, customerToken);
    expect(listed.status).toBe(200);
    expect((await listed.json() as { quotes: unknown[] }).quotes).toHaveLength(1);

    const decision = await send("/api/v1/quotes/" + quoteId + "/decision", "PATCH", { decision: "accepted" }, customerToken);
    expect(decision.status).toBe(204);
    await consumeOutboxNotifications(env.DB, 200);
    const decisionNotice = await env.DB.prepare("SELECT id FROM notifications WHERE user_id=? AND type='Quotes.Decided'").bind(artisanId).first<{ id: string }>();
    const serviceNotice = await env.DB.prepare("SELECT id FROM notifications WHERE user_id=? AND type='Services.Created'").bind(artisanId).first<{ id: string }>();
    expect(decisionNotice).not.toBeNull();
    expect(serviceNotice).not.toBeNull();
    const customerServices = await get("/api/v1/services/me", customerToken);
    expect((await customerServices.json() as { services: unknown[] }).services).toHaveLength(1);
    const service = await env.DB.prepare("SELECT id FROM service_orders WHERE quote_id=?").bind(quoteId).first<{ id: string }>();
    expect(service).not.toBeNull();
    expect((await send("/api/v1/services/" + service!.id + "/status", "PATCH", { status: "in_progress" }, artisanToken)).status).toBe(204);
    expect((await send("/api/v1/services/" + service!.id + "/status", "PATCH", { status: "completed" }, customerToken)).status).toBe(204);
    await consumeOutboxNotifications(env.DB, 300);
    const progressNotice = await env.DB.prepare("SELECT id FROM notifications WHERE user_id=? AND type='Services.StatusChanged'").bind(customerId).first<{ id: string }>();
    const completionNotice = await env.DB.prepare("SELECT id FROM notifications WHERE user_id=? AND type='Services.StatusChanged'").bind(artisanId).first<{ id: string }>();
    expect(progressNotice).not.toBeNull();
    expect(completionNotice).not.toBeNull();

    const review = await send("/api/v1/reviews", "POST", { serviceId: service!.id, rating: 5, comment: "Excellent work" }, customerToken);
    expect(review.status).toBe(201);
    const ownReviews = await get("/api/v1/reviews/me", customerToken);
    expect((await ownReviews.json() as { reviews: Array<{ service_id: string; rating: number }> }).reviews).toEqual(expect.arrayContaining([expect.objectContaining({ service_id: service!.id, rating: 5 })]));
    const reviews = await get("/api/v1/reviews/artisan/" + artisanId, artisanToken);
    expect((await reviews.json() as { reviews: unknown[] }).reviews).toHaveLength(1);
  });

  it("enforces participant messaging and serves notifications", async () => {
    const requestId = "01ARZ3NDEKTSV4RRFFQ69G5FC4";
    const quoteId = "01ARZ3NDEKTSV4RRFFQ69G5FC5";
    const serviceId = "01ARZ3NDEKTSV4RRFFQ69G5FC6";
    await env.DB.batch([
      env.DB.prepare("INSERT INTO service_requests(id,customer_id,category_id,title,description,commune,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(requestId, customerId, categoryId, "Repair plumbing", "Water leak in the kitchen", "El Eulma", 10, 10),
      env.DB.prepare("INSERT INTO quotes(id,request_id,artisan_id,amount,created_at,updated_at) VALUES(?,?,?,?,?,?)").bind(quoteId, requestId, artisanId, 3000, 10, 10),
      env.DB.prepare("INSERT INTO service_orders(id,request_id,quote_id,customer_id,artisan_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)").bind(serviceId, requestId, quoteId, customerId, artisanId, 10, 10),
    ]);
    const created = await send("/api/v1/conversations", "POST", { requestId }, customerToken);
    expect(created.status).toBe(201);
    const conversationId = (await created.json() as { id: string }).id;
    await consumeOutboxNotifications(env.DB, 150);
    expect(await env.DB.prepare("SELECT id FROM notifications WHERE user_id=?").bind(customerId).all()).toMatchObject({ results: [] });
    expect((await env.DB.prepare("SELECT id FROM notifications WHERE user_id=?").bind(artisanId).all()).results).toHaveLength(1);
    await env.DB.prepare("DELETE FROM notifications").run();
    expect((await get("/api/v1/conversations", customerToken)).status).toBe(200);
    expect((await get("/api/v1/conversations/" + conversationId + "/messages", customerToken)).status).toBe(200);
    expect((await get("/api/v1/conversations", artisanToken)).status).toBe(200);
    const sent = await send("/api/v1/conversations/" + conversationId + "/messages", "POST", { body: "Bonjour" }, customerToken);
    expect(sent.status).toBe(201);
    const artisanMessages = await get("/api/v1/conversations/" + conversationId + "/messages", artisanToken);
    expect((await artisanMessages.json() as { messages: Array<{ sender_id: string; body: string }> }).messages)
      .toEqual(expect.arrayContaining([expect.objectContaining({ sender_id: customerId, body: "Bonjour" })]));
    const outsider = await token(adminId, ["admin"]);
    expect((await get("/api/v1/conversations/" + conversationId + "/messages", outsider)).status).toBe(403);
    const unrelatedCustomer = await token("01ARZ3NDEKTSV4RRFFQ69G5FC7", ["customer"]);
    expect((await get("/api/v1/conversations/" + conversationId + "/messages", unrelatedCustomer)).status).toBe(404);

    await env.DB.batch([
      env.DB.prepare("INSERT INTO _outbox(id,aggregate_id,aggregate_type,event_type,schema_version,partition_key,payload,created_at) VALUES(?,?,?,?,?,?,?,?)")
        .bind("01ARZ3NDEKTSV4RRFFQ69G5FC7", conversationId, "Conversation", "Messaging.MessageSent", 1, customerId, JSON.stringify({ recipientId: customerId }), 100),
      env.DB.prepare("INSERT INTO _outbox(id,aggregate_id,aggregate_type,event_type,schema_version,partition_key,payload,created_at) VALUES(?,?,?,?,?,?,?,?)")
        .bind("01ARZ3NDEKTSV4RRFFQ69G5FC8", conversationId, "Conversation", "Messaging.MessageSent", 1, artisanId, JSON.stringify({ recipientId: artisanId }), 101),
    ]);
    await consumeOutboxNotifications(env.DB, 200);
    const customerNotifications = await get("/api/v1/notifications", customerToken);
    const artisanNotifications = await get("/api/v1/notifications", artisanToken);
    expect(customerNotifications.status).toBe(200);
    expect(artisanNotifications.status).toBe(200);
    const customerRows = (await customerNotifications.json() as { notifications: Array<{ id: string; user_id: string }> }).notifications;
    const artisanRows = (await artisanNotifications.json() as { notifications: Array<{ id: string; user_id: string }> }).notifications;
    expect(customerRows.length).toBe(1); // Explicit message event addressed to the customer.
    expect(artisanRows.length).toBe(2); // Actual message plus the explicit message event.
    expect(customerRows.every(row => row.user_id === customerId)).toBe(true);
    expect(artisanRows.every(row => row.user_id === artisanId)).toBe(true);
    const customerNotice = customerRows[0]!;
    const artisanNotice = artisanRows[0]!;
    expect((await send("/api/v1/notifications/" + artisanNotice.id + "/read", "PATCH", {}, customerToken)).status).toBe(204);
    const untouched = await env.DB.prepare("SELECT read_at FROM notifications WHERE id=?").bind(artisanNotice.id).first<{ read_at: number | null }>();
    expect(untouched?.read_at).toBeNull();
    expect((await send("/api/v1/notifications/" + customerNotice.id + "/read", "PATCH", {}, customerToken)).status).toBe(204);
  });

  it("creates and lists moderation cases with admin authorization", async () => {
    const report = await send("/api/v1/admin/moderation", "POST", { targetType: "user", targetId: customerId, reason: "Review account for policy issue" }, adminToken);
    expect(report.status).toBe(201);
    const cases = await get("/api/v1/admin/moderation", adminToken);
    expect((await cases.json() as { cases: unknown[] }).cases).toHaveLength(1);
    expect((await send("/api/v1/admin/moderation", "POST", { targetType: "user", targetId: customerId, reason: "Report" }, customerToken)).status).toBe(403);
  });
});
