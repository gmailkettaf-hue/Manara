import { beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { ConflictError, TooManyRequestsError, UnauthorizedError } from "@amal/errors";
import type { Env } from "../../../types";
import { AccountsRepository } from "../repositories/accounts.repository";
import { AccountsService } from "../services/accounts.service";

const workerEnv: Env = {
  DB: env.DB,
  APP_ENV: "test",
  JWT_SECRET: "workers-vitest-test-secret-32-characters-minimum",
  AUTH_PEPPER: "workers-vitest-test-pepper-32-characters-minimum",
};
const meta = { ip: "198.51.100.25", userAgent: "AMAL tests" };
const password = "correct-horse-battery";

function service() {
  return new AccountsService(env.DB, workerEnv);
}

async function registerAndVerify(phone = "0551234567", displayName = "Test User") {
  const accounts = service();
  const challenge = await accounts.register({
    phone,
    password,
    displayName,
    roles: ["customer", "artisan"],
  }, meta);
  const session = await accounts.verifyOtp({
    challengeId: challenge.challengeId,
    code: "000000",
  }, meta);
  return { accounts, challenge, session };
}

describe("Accounts service", () => {
  beforeEach(async () => {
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
  });

  it("registers, verifies and publishes the account event atomically", async () => {
    const accounts = service();
    const challenge = await accounts.register({
      phone: "0551234567",
      password,
      displayName: "Test User",
      roles: ["customer", "artisan"],
    }, meta);

    expect(challenge.debugCode).toBe("000000");
    expect(challenge.challengeId).toHaveLength(26);

    const pending = await env.DB.prepare("SELECT status FROM users WHERE phone = ?")
      .bind("+213551234567").first<{ status: string }>();
    expect(pending?.status).toBe("pending_verification");

    const session = await accounts.verifyOtp({ challengeId: challenge.challengeId, code: "000000" }, meta);
    expect(session.tokenType).toBe("Bearer");
    expect(session.expiresIn).toBe(900);
    expect(session.user.roles).toEqual(["artisan", "customer"]);

    const active = await env.DB.prepare("SELECT status, phone_verified_at FROM users WHERE id = ?")
      .bind(session.user.id).first<{ status: string; phone_verified_at: number | null }>();
    expect(active?.status).toBe("active");
    expect(active?.phone_verified_at).not.toBeNull();

    const event = await env.DB.prepare(
      "SELECT event_type FROM _outbox WHERE aggregate_id = ? AND event_type = 'Accounts.UserRegistered'",
    ).bind(session.user.id).first<{ event_type: string }>();
    expect(event?.event_type).toBe("Accounts.UserRegistered");
    const verifiedEvent = await env.DB.prepare(
      "SELECT event_type FROM _outbox WHERE aggregate_id = ? AND event_type = 'Accounts.UserVerified'",
    ).bind(session.user.id).first<{ event_type: string }>();
    expect(verifiedEvent?.event_type).toBe("Accounts.UserVerified");
  });

  it("rejects duplicate phone registration", async () => {
    const accounts = service();
    await accounts.register({ phone: "0551234567", password, displayName: "First", roles: ["customer"] }, meta);
    await expect(accounts.register({
      phone: "+213551234567",
      password,
      displayName: "Second",
      roles: ["artisan"],
    }, meta)).rejects.toBeInstanceOf(ConflictError);
  });

  it("logs in, rotates refresh tokens, and revokes the new session on logout", async () => {
    const { accounts, session } = await registerAndVerify();
    const login = await accounts.login({ phone: "0551234567", password }, meta);
    expect(login.user.id).toBe(session.user.id);
    expect(login.refreshToken).not.toBe(session.refreshToken);

    const refreshed = await accounts.refresh(login.refreshToken, meta);
    expect(refreshed.refreshToken).not.toBe(login.refreshToken);
    await expect(accounts.refresh(login.refreshToken, meta)).rejects.toBeInstanceOf(UnauthorizedError);

    await accounts.logout(refreshed.refreshToken);
    await expect(accounts.refresh(refreshed.refreshToken, meta)).rejects.toBeInstanceOf(UnauthorizedError);
  }, 20_000);

  it("upgrades a legacy PBKDF2 hash after successful login", async () => {
    const { session } = await registerAndVerify();
    const salt = new Uint8Array(16).fill(7);
    const material = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const derived = new Uint8Array(await crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: salt.buffer,
      iterations: 100_000,
      hash: "SHA-256",
    }, material, 256));
    const encode = (bytes: Uint8Array) => {
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    };
    const legacyHash = "pbkdf2-sha256$100000$" + encode(salt) + "$" + encode(derived);
    await env.DB.prepare("UPDATE user_credentials SET password_hash = ? WHERE user_id = ?")
      .bind(legacyHash, session.user.id).run();

    await service().login({ phone: "0551234567", password }, meta);
    const updated = await env.DB.prepare("SELECT password_hash FROM user_credentials WHERE user_id = ?")
      .bind(session.user.id).first<{ password_hash: string }>();
    const hashParts = updated?.password_hash.split(String.fromCharCode(36));
    expect(hashParts?.[0]).toBe("pbkdf2-sha256-peppered");
    expect(hashParts?.[1]).toBe("100000");
  }, 20_000);

  it("limits OTP requests and locks a challenge after five invalid codes", async () => {
    const accounts = service();
    const challenge = await accounts.register({
      phone: "0551234567",
      password,
      displayName: "Test User",
      roles: ["customer"],
    }, meta);

    await accounts.requestOtp({ phone: "0551234567" }, meta);
    await accounts.requestOtp({ phone: "0551234567" }, meta);
    await expect(accounts.requestOtp({ phone: "0551234567" }, meta))
      .rejects.toBeInstanceOf(TooManyRequestsError);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(accounts.verifyOtp({ challengeId: challenge.challengeId, code: "111111" }, meta))
        .rejects.toBeInstanceOf(UnauthorizedError);
    }
    await expect(accounts.verifyOtp({ challengeId: challenge.challengeId, code: "000000" }, meta))
      .rejects.toBeInstanceOf(TooManyRequestsError);
  });

  it("locks an account after five failed logins and enforces the IP ceiling", async () => {
    const accounts = service();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(accounts.login({ phone: "0551234567", password }, meta))
        .rejects.toBeInstanceOf(UnauthorizedError);
    }
    await expect(accounts.login({ phone: "0551234567", password }, meta))
      .rejects.toBeInstanceOf(TooManyRequestsError);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const phone = `055000000${attempt}`;
      await expect(accounts.login({ phone, password }, { ...meta, ip: "198.51.100.99" }))
        .rejects.toBeInstanceOf(UnauthorizedError);
    }
    await expect(accounts.login({ phone: "0550000010", password }, { ...meta, ip: "198.51.100.99" }))
      .rejects.toBeInstanceOf(TooManyRequestsError);
  });

  it("creates and removes global user blocks with ownership-scoped queries", async () => {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, phone, display_name, status, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?)")
        .bind("01ARZ3NDEKTSV4RRFFQ69G5FAV", "+213551111111", "Blocker", Date.now(), Date.now()),
      env.DB.prepare("INSERT INTO users (id, phone, display_name, status, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?)")
        .bind("01ARZ3NDEKTSV4RRFFQ69G5FAW", "+213552222222", "Blocked", Date.now(), Date.now()),
    ]);
    const repository = new AccountsRepository(env.DB);
    await repository.blockUser("01ARZ3NDEKTSV4RRFFQ69G5FAV", "01ARZ3NDEKTSV4RRFFQ69G5FAW", "spam");
    expect(await repository.hasUserBlock("01ARZ3NDEKTSV4RRFFQ69G5FAV", "01ARZ3NDEKTSV4RRFFQ69G5FAW")).toBe(true);
    await expect(repository.blockUser("01ARZ3NDEKTSV4RRFFQ69G5FAV", "01ARZ3NDEKTSV4RRFFQ69G5FAW"))
      .rejects.toThrow();
    expect(await repository.unblockUser("01ARZ3NDEKTSV4RRFFQ69G5FAV", "01ARZ3NDEKTSV4RRFFQ69G5FAW")).toBe(true);
    expect(await repository.hasUserBlock("01ARZ3NDEKTSV4RRFFQ69G5FAV", "01ARZ3NDEKTSV4RRFFQ69G5FAW")).toBe(false);
    expect(await repository.unblockUser("01ARZ3NDEKTSV4RRFFQ69G5FAV", "01ARZ3NDEKTSV4RRFFQ69G5FAW")).toBe(false);
    const events = await env.DB.prepare(
      "SELECT event_type FROM _outbox WHERE aggregate_id = ? AND event_type IN ('Accounts.UserBlocked', 'Accounts.UserUnblocked') ORDER BY event_type",
    ).bind("01ARZ3NDEKTSV4RRFFQ69G5FAV").all<{ event_type: string }>();
    expect(events.results.map(row => row.event_type)).toEqual(["Accounts.UserBlocked", "Accounts.UserUnblocked"]);
  });
  it("rejects unavailable OTP delivery, invalid phone input and verified-account OTP requests", async () => {
    const accounts = service();
    await expect(accounts.register({
      phone: "invalid",
      password,
      displayName: "Bad Phone",
      roles: ["customer"],
    }, meta)).rejects.toThrow();

    const staging = new AccountsService(env.DB, {
      ...workerEnv,
      APP_ENV: "staging",
    });
    await expect(staging.register({
      phone: "0551234567",
      password,
      displayName: "Staging",
      roles: ["customer"],
    }, meta)).rejects.toThrow("Production OTP delivery is not configured");

    const pending = service();
    await pending.register({
      phone: "0553333333",
      password,
      displayName: "Pending",
      roles: ["customer"],
    }, meta);
    await expect(staging.requestOtp({ phone: "0553333333" }, meta))
      .rejects.toThrow("Production OTP delivery is not configured");

    const { accounts: activeAccounts } = await registerAndVerify();
    await expect(activeAccounts.requestOtp({ phone: "0551234567" }, meta))
      .rejects.toBeInstanceOf(ConflictError);
    await expect(activeAccounts.requestOtp({ phone: "0559999999" }, meta))
      .rejects.toThrow();
  });

  it("returns account details and rejects refresh after suspension", async () => {
    const { accounts, session } = await registerAndVerify();
    const profile = await accounts.me(session.user.id);
    expect(profile.phone).toBe("+213551234567");
    expect(profile.roles).toEqual(["artisan", "customer"]);

    await env.DB.prepare("UPDATE users SET status = 'suspended' WHERE id = ?")
      .bind(session.user.id).run();
    await expect(accounts.refresh(session.refreshToken, meta))
      .rejects.toBeInstanceOf(UnauthorizedError);
    await expect(accounts.me("01ARZ3NDEKTSV4RRFFQ69G5FAZ"))
      .rejects.toThrow();
  }, 20_000);

  it("validates block ownership, duplicate blocks and scheduled cleanup", async () => {
    const { accounts, session } = await registerAndVerify("0551111111", "Blocker");
    const other = await registerAndVerify("0552222222", "Blocked");
    await expect(accounts.blockUser(session.user.id, session.user.id))
      .rejects.toThrow();
    await expect(accounts.blockUser(session.user.id, "01ARZ3NDEKTSV4RRFFQ69G5FAZ"))
      .rejects.toThrow();

    await accounts.blockUser(session.user.id, other.session.user.id, "abuse");
    await expect(accounts.blockUser(session.user.id, other.session.user.id, "duplicate"))
      .rejects.toBeInstanceOf(ConflictError);
    expect(await accounts.hasUserBlock(session.user.id, other.session.user.id)).toBe(true);
    expect(await accounts.unblockUser(session.user.id, other.session.user.id)).toBe(true);
    expect(await accounts.unblockUser(session.user.id, other.session.user.id)).toBe(false);
    await accounts.runMaintenance(Date.now() + 31 * 24 * 60 * 60 * 1000);
  }, 20_000);

});
