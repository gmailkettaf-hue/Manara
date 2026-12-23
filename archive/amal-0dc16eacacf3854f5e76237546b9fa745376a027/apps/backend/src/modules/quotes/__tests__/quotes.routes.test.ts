import { beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { app } from "../../../index";
import type { Env } from "../../../types";

const workerEnv: Env = {
  DB: env.DB,
  APP_ENV: "test",
  JWT_SECRET: "workers-vitest-test-secret-32-characters-minimum",
  AUTH_PEPPER: "workers-vitest-test-pepper-32-characters-minimum",
};

async function clearDatabase() {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM messages"),
    env.DB.prepare("DELETE FROM conversations"),
    env.DB.prepare("DELETE FROM reviews"),
    env.DB.prepare("DELETE FROM service_orders"),
    env.DB.prepare("DELETE FROM quotes"),
    env.DB.prepare("DELETE FROM service_requests"),
    env.DB.prepare("DELETE FROM artisan_service_offerings"),
    env.DB.prepare("DELETE FROM artisan_profiles"),
    env.DB.prepare("DELETE FROM customer_profiles"),
    env.DB.prepare("DELETE FROM customer_addresses"),
    env.DB.prepare("DELETE FROM notifications"),
    env.DB.prepare("DELETE FROM user_blocks"),
    env.DB.prepare("DELETE FROM sessions"),
    env.DB.prepare("DELETE FROM verification_tokens"),
    env.DB.prepare("DELETE FROM login_attempts"),
    env.DB.prepare("DELETE FROM user_roles"),
    env.DB.prepare("DELETE FROM user_credentials"),
    env.DB.prepare("DELETE FROM users"),
    env.DB.prepare("DELETE FROM _outbox"),
    env.DB.prepare("DELETE FROM _outbox_dlq"),
    env.DB.prepare("DELETE FROM _inbox"),
    env.DB.prepare("DELETE FROM _idempotency"),
  ]);
}

async function jsonRequest(path: string, body: unknown, token?: string) {
  return app.request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  }, workerEnv);
}

async function registerAndVerify(phone: string, role: "customer" | "artisan") {
  const registration = await jsonRequest("/api/v1/accounts/register", {
    phone,
    password: "transaction-test-Password-2026",
    displayName: role === "customer" ? "Transaction Customer" : "Transaction Artisan",
    roles: [role],
  });
  expect(registration.status).toBe(201);
  const challenge = await registration.json() as { challengeId: string; debugCode: string };
  expect(challenge.debugCode).toBe("000000");

  const verification = await jsonRequest("/api/v1/accounts/verify-otp", {
    challengeId: challenge.challengeId,
    code: challenge.debugCode,
  });
  expect(verification.status).toBe(200);
  return await verification.json() as {
    accessToken: string;
    user: { id: string };
  };
}

describe("Quote decision transaction", () => {
  beforeEach(clearDatabase);

  it("allows exactly one concurrent acceptance and creates one service order", async () => {
    const customer = await registerAndVerify("0557000001", "customer");
    const artisan = await registerAndVerify("0667000002", "artisan");

    const createdRequest = await jsonRequest("/api/v1/requests", {
      categoryId: "01ARZ3NDEKTSV4RRFFQ69G5F01",
      itemId: "01ARZ3NDEKTSV4RRFFQ69G5G01",
      title: "Concurrent acceptance test",
      description: "Verify one accepted quote creates exactly one service order.",
      commune: "El Eulma",
    }, customer.accessToken);
    expect(createdRequest.status).toBe(201);
    const request = await createdRequest.json() as { id: string; status: string };
    expect(request.status).toBe("open");

    const createdQuote = await jsonRequest("/api/v1/quotes", {
      requestId: request.id,
      amount: 4500,
      description: "Concurrent acceptance test quote",
      estimatedDays: 2,
    }, artisan.accessToken);
    expect(createdQuote.status).toBe(201);
    const quote = await createdQuote.json() as { id: string; status: string };
    expect(quote.status).toBe("pending");

    const decide = () => app.request(`/api/v1/quotes/${quote.id}/decision`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customer.accessToken}`,
      },
      body: JSON.stringify({ decision: "accepted" }),
    }, workerEnv);
    const results = await Promise.all([decide(), decide()]);
    expect(results.map(response => response.status).sort()).toEqual([204, 409]);

    const persistedQuote = await env.DB.prepare("SELECT status FROM quotes WHERE id=?")
      .bind(quote.id).first<{ status: string }>();
    expect(persistedQuote?.status).toBe("accepted");

    const persistedRequest = await env.DB.prepare("SELECT status FROM service_requests WHERE id=?")
      .bind(request.id).first<{ status: string }>();
    expect(persistedRequest?.status).toBe("accepted");

    const serviceOrders = await env.DB.prepare("SELECT COUNT(*) AS total FROM service_orders WHERE quote_id=?")
      .bind(quote.id).first<{ total: number }>();
    expect(serviceOrders?.total).toBe(1);

    const serviceOrder = await env.DB.prepare("SELECT id FROM service_orders WHERE quote_id=?")
      .bind(quote.id).first<{ id: string }>();
    expect(serviceOrder?.id).toBeTruthy();

    const quoteEvent = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM _outbox WHERE aggregate_id=? AND event_type='Quotes.Decided'",
    ).bind(quote.id).first<{ total: number }>();
    expect(quoteEvent?.total).toBe(1);

    const serviceEvent = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM _outbox WHERE aggregate_id=? AND event_type='Services.Created'",
    ).bind(serviceOrder!.id).first<{ total: number }>();
    expect(serviceEvent?.total).toBe(1);
  }, 30_000);
});
