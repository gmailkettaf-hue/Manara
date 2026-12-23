import { beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import type { Env } from "../../../types";
import { app } from "../../../index";
import { signAccessToken } from "../services/crypto";

const workerEnv: Env = {
  DB: env.DB,
  APP_ENV: "test",
  JWT_SECRET: "workers-vitest-test-secret-32-characters-minimum",
  AUTH_PEPPER: "workers-vitest-test-pepper-32-characters-minimum",
};
const secret = workerEnv.JWT_SECRET;
const password = "correct-horse-battery";

async function clearDatabase() {
  await env.DB.batch([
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

function jsonRequest(path: string, body: unknown, token?: string) {
  return app.request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  }, workerEnv);
}

async function registerAndVerify(phone: string) {
  const registration = await jsonRequest("/api/v1/accounts/register", {
    phone,
    password,
    displayName: "Route Test",
    roles: ["customer"],
  });
  const challenge = await registration.json() as { challengeId: string };
  const verification = await jsonRequest("/api/v1/accounts/verify-otp", {
    challengeId: challenge.challengeId,
    code: "000000",
  });
  return await verification.json() as {
    accessToken: string;
    refreshToken: string;
    user: { id: string };
  };
}

describe("Accounts HTTP routes", () => {
  beforeEach(clearDatabase);

  it("supports registration, verification, current account, login, refresh and logout", async () => {
    const registration = await jsonRequest("/api/v1/accounts/register", {
      phone: "0551234567",
      password,
      displayName: "Route Test",
      roles: ["customer"],
    });
    expect(registration.status).toBe(201);
    const challenge = await registration.json() as { challengeId: string; debugCode: string };

    const verification = await jsonRequest("/api/v1/accounts/verify-otp", {
      challengeId: challenge.challengeId,
      code: challenge.debugCode,
    });
    expect(verification.status).toBe(200);
    const verified = await verification.json() as {
      accessToken: string;
      refreshToken: string;
      user: { id: string };
    };

    const me = await app.request("/api/v1/accounts/me", {
      headers: { Authorization: `Bearer ${verified.accessToken}` },
    }, workerEnv);
    expect(me.status).toBe(200);
    expect((await me.json() as { id: string }).id).toBe(verified.user.id);

    const badLogin = await jsonRequest("/api/v1/accounts/login", {
      phone: "0551234567",
      password: "incorrect-password",
    });
    expect(badLogin.status).toBe(401);

    const login = await jsonRequest("/api/v1/accounts/login", {
      phone: "0551234567",
      password,
    });
    expect(login.status).toBe(200);
    const loggedIn = await login.json() as { refreshToken: string };

    const refresh = await jsonRequest("/api/v1/accounts/refresh", {
      refreshToken: loggedIn.refreshToken,
    });
    expect(refresh.status).toBe(200);
    const rotated = await refresh.json() as { refreshToken: string };

    const logout = await jsonRequest("/api/v1/accounts/logout", {
      refreshToken: rotated.refreshToken,
    });
    expect(logout.status).toBe(204);
    const reused = await jsonRequest("/api/v1/accounts/refresh", {
      refreshToken: rotated.refreshToken,
    });
    expect(reused.status).toBe(401);
  }, 20_000);

  it("allows only one concurrent refresh rotation for the same token", async () => {
    const session = await registerAndVerify("0553333333");
    const attempts = await Promise.all([
      jsonRequest("/api/v1/accounts/refresh", { refreshToken: session.refreshToken }),
      jsonRequest("/api/v1/accounts/refresh", { refreshToken: session.refreshToken }),
    ]);
    expect(attempts.map(response => response.status).sort()).toEqual([200, 401]);
    const winner = attempts.find(response => response.status === 200)!;
    const rotated = await winner.json() as { refreshToken: string };
    expect(rotated.refreshToken).not.toBe(session.refreshToken);
    expect((await jsonRequest("/api/v1/accounts/refresh", { refreshToken: session.refreshToken })).status).toBe(401);
  }, 20_000);

  it("returns the documented input and conflict errors", async () => {
    const malformed = await app.request("/api/v1/accounts/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    }, workerEnv);
    expect(malformed.status).toBe(400);

    const invalid = await jsonRequest("/api/v1/accounts/register", {
      phone: "not-a-phone",
      password,
      displayName: "Invalid",
    });
    expect(invalid.status).toBe(422);

    const first = await jsonRequest("/api/v1/accounts/register", {
      phone: "0551234567",
      password,
      displayName: "First",
    });
    expect(first.status).toBe(201);
    const duplicate = await jsonRequest("/api/v1/accounts/register", {
      phone: "+213551234567",
      password,
      displayName: "Duplicate",
    });
    expect(duplicate.status).toBe(409);

    const missing = await jsonRequest("/api/v1/accounts/request-otp", { phone: "0559999999" });
    expect(missing.status).toBe(404);
  });

  it("enforces authentication, role guards and user block permissions", async () => {
    const missingAuth = await app.request("/api/v1/accounts/me", undefined, workerEnv);
    expect(missingAuth.status).toBe(401);
    const invalidToken = await app.request("/api/v1/accounts/me", {
      headers: { Authorization: "Bearer invalid.token.value" },
    }, workerEnv);
    expect(invalidToken.status).toBe(401);

    const invalidRole = await signAccessToken(
      "01ARZ3NDEKTSV4RRFFQ69G5FAV",
      ["unknown"],
      secret,
    );
    const forbidden = await app.request("/api/v1/accounts/me", {
      headers: { Authorization: `Bearer ${invalidRole.token}` },
    }, workerEnv);
    expect(forbidden.status).toBe(403);

    const unknownUser = await signAccessToken(
      "01ARZ3NDEKTSV4RRFFQ69G5FAV",
      ["customer"],
      secret,
    );
    const notFound = await app.request("/api/v1/accounts/me", {
      headers: { Authorization: `Bearer ${unknownUser.token}` },
    }, workerEnv);
    expect(notFound.status).toBe(404);

    const blocker = await registerAndVerify("0551111111");
    const blocked = await registerAndVerify("0552222222");
    const block = await jsonRequest(
      `/api/v1/accounts/blocks/${blocked.user.id}`,
      { reason: "spam" },
      blocker.accessToken,
    );
    expect(block.status).toBe(204);

    const unblock = await app.request(`/api/v1/accounts/blocks/${blocked.user.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${blocker.accessToken}` },
    }, workerEnv);
    expect(unblock.status).toBe(204);

    const invalidId = await jsonRequest("/api/v1/accounts/blocks/not-a-ulid", {}, blocker.accessToken);
    expect(invalidId.status).toBe(422);
  }, 20_000);

  it("returns 429 when the OTP request budget is exhausted", async () => {
    await jsonRequest("/api/v1/accounts/register", {
      phone: "0551234567",
      password,
      displayName: "Rate Test",
    });
    expect((await jsonRequest("/api/v1/accounts/request-otp", { phone: "0551234567" })).status).toBe(200);
    expect((await jsonRequest("/api/v1/accounts/request-otp", { phone: "0551234567" })).status).toBe(200);
    expect((await jsonRequest("/api/v1/accounts/request-otp", { phone: "0551234567" })).status).toBe(429);
  }, 20_000);
});
