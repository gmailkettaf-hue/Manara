import { ulid } from "ulid";
import { publishOutbox, publishOutboxIfChanged } from "@amal/events";

export interface AccountRow {
  id: string;
  phone: string;
  display_name: string;
  status: "pending_verification" | "active" | "suspended";
  phone_verified_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface CredentialRow {
  user_id: string;
  password_hash: string;
}

export interface VerificationRow {
  id: string;
  user_id: string;
  phone: string;
  token_hash: string;
  attempts: number;
  expires_at: number;
  consumed_at: number | null;
  locked_until: number | null;
}

export interface SessionInput {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: number;
  createdAt: number;
  ip: string;
  userAgent: string | null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  refresh_token_hash: string;
  expires_at: number;
  revoked_at: number | null;
}

async function retrySqliteBusy<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/SQLITE_BUSY|database is locked/i.test(message) || attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 25 * (2 ** attempt)));
    }
  }
}

export class AccountsRepository {
  constructor(private readonly db: D1Database) {}

  findUserByPhone(phone: string): Promise<AccountRow | null> {
    return this.db.prepare(
      "SELECT id, phone, display_name, status, phone_verified_at, created_at, updated_at FROM users WHERE phone = ? LIMIT 1",
    ).bind(phone).first<AccountRow>();
  }

  getUserById(userId: string): Promise<AccountRow | null> {
    return this.db.prepare(
      "SELECT id, phone, display_name, status, phone_verified_at, created_at, updated_at FROM users WHERE id = ? LIMIT 1",
    ).bind(userId).first<AccountRow>();
  }

  getCredential(userId: string): Promise<CredentialRow | null> {
    return this.db.prepare(
      "SELECT user_id, password_hash FROM user_credentials WHERE user_id = ? LIMIT 1",
    ).bind(userId).first<CredentialRow>();
  }

  async getRoles(userId: string): Promise<string[]> {
    const result = await this.db.prepare(
      "SELECT role FROM user_roles WHERE user_id = ? ORDER BY role",
    ).bind(userId).all<{ role: string }>();
    return result.results.map(row => row.role);
  }

  async createAccount(input: {
    id: string;
    phone: string;
    displayName: string;
    passwordHash: string;
    roles: string[];
    verification: { id: string; tokenHash: string; expiresAt: number };
    now: number;
  }): Promise<void> {
    const statements = [
      this.db.prepare(
        "INSERT INTO users (id, phone, display_name, status, created_at, updated_at) VALUES (?, ?, ?, 'pending_verification', ?, ?)",
      ).bind(input.id, input.phone, input.displayName, input.now, input.now),
      this.db.prepare(
        "INSERT INTO user_credentials (user_id, password_hash, password_updated_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(input.id, input.passwordHash, input.now, input.now, input.now),
      ...input.roles.map(role => this.db.prepare(
        "INSERT INTO user_roles (user_id, role, assigned_at) VALUES (?, ?, ?)",
      ).bind(input.id, role, input.now)),
      this.db.prepare(
        "INSERT INTO verification_tokens (id, user_id, phone, token_hash, purpose, attempts, expires_at, created_at) VALUES (?, ?, ?, ?, 'phone_verification', 0, ?, ?)",
      ).bind(input.verification.id, input.id, input.phone, input.verification.tokenHash, input.verification.expiresAt, input.now),
      ...publishOutbox(this.db, {
        id: ulid(),
        aggregateId: input.id,
        aggregateType: "User",
        eventType: "Accounts.UserRegistered",
        schemaVersion: 1,
        partitionKey: input.id,
        payload: { userId: input.id, roles: input.roles },
        createdAt: input.now,
      }),
    ];
    await retrySqliteBusy(() => this.db.batch(statements));
  }

  async createVerification(input: {
    id: string;
    userId: string;
    phone: string;
    tokenHash: string;
    expiresAt: number;
    now: number;
  }): Promise<void> {
    await retrySqliteBusy(() => this.db.batch([
      this.db.prepare(
        "UPDATE verification_tokens SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL",
      ).bind(input.now, input.userId),
      this.db.prepare(
        "INSERT INTO verification_tokens (id, user_id, phone, token_hash, purpose, attempts, expires_at, created_at) VALUES (?, ?, ?, ?, 'phone_verification', 0, ?, ?)",
      ).bind(input.id, input.userId, input.phone, input.tokenHash, input.expiresAt, input.now),
    ]));
  }

  getVerification(id: string): Promise<VerificationRow | null> {
    return this.db.prepare(
      "SELECT id, user_id, phone, token_hash, attempts, expires_at, consumed_at, locked_until FROM verification_tokens WHERE id = ? LIMIT 1",
    ).bind(id).first<VerificationRow>();
  }

  async incrementVerificationAttempts(id: string, now: number): Promise<void> {
    await retrySqliteBusy(() => this.db.prepare(
      "UPDATE verification_tokens SET attempts = attempts + 1, locked_until = CASE WHEN attempts + 1 >= 5 THEN ? ELSE locked_until END WHERE id = ? AND consumed_at IS NULL",
    ).bind(now + 60 * 60 * 1000, id).run());
  }

  async recordRateLimitedAttempt(input: {
    phone: string;
    ip: string;
    action: "otp_request" | "otp_verify" | "login";
    dimension: "phone" | "ip";
    limit: number;
    windowMs: number;
    now: number;
  }): Promise<string | null> {
    const id = ulid();
    const column = input.dimension === "phone" ? "phone" : "ip";
    const value = input.dimension === "phone" ? input.phone : input.ip;
    const result = await retrySqliteBusy(() => this.db.prepare(
      `INSERT INTO login_attempts (id, phone, ip, action, success, attempted_at)
       SELECT ?, ?, ?, ?, 0, ?
       WHERE (SELECT COUNT(*) FROM login_attempts WHERE ${column} = ? AND action = ? AND attempted_at >= ?) < ?`,
    ).bind(
      id, input.phone, input.ip, input.action, input.now,
      value, input.action, input.now - input.windowMs, input.limit,
    ).run());
    return result.meta.changes === 1 ? id : null;
  }

  async updatePasswordHash(userId: string, passwordHash: string, now: number): Promise<void> {
    await retrySqliteBusy(() => this.db.prepare(
      "UPDATE user_credentials SET password_hash = ?, password_updated_at = ?, updated_at = ? WHERE user_id = ?",
    ).bind(passwordHash, now, now, userId).run());
  }

  async countFailedLogins(phone: string, since: number): Promise<number> {
    const result = await this.db.prepare(
      "SELECT COUNT(*) AS total FROM login_attempts WHERE phone = ? AND action = 'login' AND success = 0 AND attempted_at >= ?",
    ).bind(phone, since).first<{ total: number }>();
    return result?.total ?? 0;
  }

  async markAttemptSuccessful(id: string): Promise<void> {
    await retrySqliteBusy(() => this.db.prepare("UPDATE login_attempts SET success = 1 WHERE id = ?").bind(id).run());
  }

  async verifyAndCreateSession(input: {
    userId: string;
    verificationId: string;
    session: SessionInput;
    now: number;
  }): Promise<boolean> {
    const statements = [
      this.db.prepare(
        "UPDATE verification_tokens SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ? AND (locked_until IS NULL OR locked_until <= ?)",
      ).bind(input.now, input.verificationId, input.now, input.now),
      this.db.prepare(
        "UPDATE users SET status = 'active', phone_verified_at = ?, updated_at = ? WHERE id = ? AND status = 'pending_verification' AND changes() = 1",
      ).bind(input.now, input.now, input.userId),
      this.sessionInsertIfChanged(input.session),
      ...publishOutboxIfChanged(this.db, {
        id: ulid(),
        aggregateId: input.userId,
        aggregateType: "User",
        eventType: "Accounts.UserVerified",
        schemaVersion: 1,
        partitionKey: input.userId,
        payload: { userId: input.userId },
        createdAt: input.now,
      }),
    ];
    const results = await retrySqliteBusy(() => this.db.batch(statements));
    return results[2].meta.changes === 1;
  }

  async createSession(session: SessionInput): Promise<void> {
    await retrySqliteBusy(() => this.db.batch([this.sessionInsert(session)]));
  }

  private sessionInsert(session: SessionInput): D1PreparedStatement {
    return this.db.prepare(
      "INSERT INTO sessions (id, user_id, refresh_token_hash, expires_at, created_at, last_used_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      session.id, session.userId, session.refreshTokenHash, session.expiresAt,
      session.createdAt, session.createdAt, session.ip, session.userAgent,
    );
  }

  private sessionInsertIfChanged(session: SessionInput): D1PreparedStatement {
    return this.db.prepare(
      "INSERT INTO sessions (id, user_id, refresh_token_hash, expires_at, created_at, last_used_at, ip, user_agent) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1",
    ).bind(
      session.id, session.userId, session.refreshTokenHash, session.expiresAt,
      session.createdAt, session.createdAt, session.ip, session.userAgent,
    );
  }

  getSessionByHash(hash: string, now: number): Promise<SessionRow | null> {
    return this.db.prepare(
      "SELECT id, user_id, refresh_token_hash, expires_at, revoked_at FROM sessions WHERE refresh_token_hash = ? AND expires_at > ? AND revoked_at IS NULL LIMIT 1",
    ).bind(hash, now).first<SessionRow>();
  }

  async rotateSession(oldSession: SessionRow, nextSession: SessionInput): Promise<boolean> {
    const results = await retrySqliteBusy(() => this.db.batch([
      this.db.prepare("DELETE FROM sessions WHERE id = ? AND refresh_token_hash = ?")
        .bind(oldSession.id, oldSession.refresh_token_hash),
      this.db.prepare(
        "INSERT INTO sessions (id, user_id, refresh_token_hash, expires_at, created_at, last_used_at, ip, user_agent) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1",
      ).bind(
        nextSession.id, nextSession.userId, nextSession.refreshTokenHash, nextSession.expiresAt,
        nextSession.createdAt, nextSession.createdAt, nextSession.ip, nextSession.userAgent,
      ),
    ]));
    return results[1].meta.changes === 1;
  }

  async deleteSessionByHash(hash: string): Promise<void> {
    await retrySqliteBusy(() => this.db.prepare("DELETE FROM sessions WHERE refresh_token_hash = ?").bind(hash).run());
  }

  async getAccount(userId: string): Promise<{ user: AccountRow; roles: string[] } | null> {
    const user = await this.getUserById(userId);
    if (!user) return null;
    return { user, roles: await this.getRoles(userId) };
  }

  async hasUserBlock(blockerUserId: string, blockedUserId: string): Promise<boolean> {
    const result = await this.db.prepare(
      "SELECT 1 AS found FROM user_blocks WHERE blocker_user_id = ? AND blocked_user_id = ? LIMIT 1",
    ).bind(blockerUserId, blockedUserId).first<{ found: number }>();
    return result !== null;
  }

  async blockUser(blockerUserId: string, blockedUserId: string, reason?: string): Promise<void> {
    const now = Date.now();
    await retrySqliteBusy(() => this.db.batch([
      this.db.prepare(
        "INSERT INTO user_blocks (id, blocker_user_id, blocked_user_id, reason, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(ulid(), blockerUserId, blockedUserId, reason ?? null, now),
      ...publishOutboxIfChanged(this.db, {
        id: ulid(),
        aggregateId: blockerUserId,
        aggregateType: "User",
        eventType: "Accounts.UserBlocked",
        schemaVersion: 1,
        partitionKey: blockerUserId,
        payload: { blockerUserId, blockedUserId },
        createdAt: now,
      }),
    ]));
  }

  async unblockUser(blockerUserId: string, blockedUserId: string): Promise<boolean> {
    const now = Date.now();
    const results = await retrySqliteBusy(() => this.db.batch([
      this.db.prepare(
        "DELETE FROM user_blocks WHERE blocker_user_id = ? AND blocked_user_id = ?",
      ).bind(blockerUserId, blockedUserId),
      ...publishOutboxIfChanged(this.db, {
        id: ulid(),
        aggregateId: blockerUserId,
        aggregateType: "User",
        eventType: "Accounts.UserUnblocked",
        schemaVersion: 1,
        partitionKey: blockerUserId,
        payload: { blockerUserId, blockedUserId },
        createdAt: now,
      }),
    ]));
    return results[0].meta.changes === 1;
  }

  async runMaintenance(now = Date.now()): Promise<void> {
    await retrySqliteBusy(() => this.db.batch([
      this.db.prepare(`DELETE FROM verification_tokens WHERE id IN (
        SELECT id FROM verification_tokens WHERE expires_at < ? OR consumed_at < ?
        ORDER BY created_at LIMIT 500
      )`).bind(now - 7 * 24 * 60 * 60 * 1000, now - 7 * 24 * 60 * 60 * 1000),
      this.db.prepare(`DELETE FROM sessions WHERE id IN (
        SELECT id FROM sessions WHERE expires_at < ? OR revoked_at < ?
        ORDER BY expires_at LIMIT 500
      )`).bind(now, now - 30 * 24 * 60 * 60 * 1000),
      this.db.prepare(`DELETE FROM login_attempts WHERE id IN (
        SELECT id FROM login_attempts WHERE attempted_at < ?
        ORDER BY attempted_at LIMIT 500
      )`).bind(now - 30 * 24 * 60 * 60 * 1000),
    ]));
  }
}
