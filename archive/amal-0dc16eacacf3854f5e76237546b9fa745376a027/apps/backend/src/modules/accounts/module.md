# Accounts Module

## 1. Purpose and ownership
Root identity module. Owns account registration, phone verification, credentials, sessions, roles, login throttling and global user blocks.

## 2. Owned database tables
- users
- user_credentials
- sessions
- user_roles
- verification_tokens
- login_attempts
- user_blocks

## 3. Public API exports
- registerAccountsRoutes(app)
- accountsAuth (DI implementation registered by backend bootstrap)
- getAccountById(userId)
- hasUserBlock(blockerUserId, blockedUserId)
- blockUser(blockerUserId, blockedUserId, reason?)
- unblockUser(blockerUserId, blockedUserId)
- runAccountsMaintenance(db)

No other module may import this module's repositories or services.

## 4. Commands and queries
Commands: register, request OTP, verify OTP, login, rotate refresh token, logout, block, unblock.
Queries: current account, account by ID, role set, block relationship.

## 5. Domain events
- Accounts.UserRegistered
- Accounts.UserVerified
- Accounts.UserBlocked
- Accounts.UserUnblocked

Events are appended through shared/events and committed in the same D1 batch as the state change.

## 6. Dependencies and allowed cross-module calls
- Depends on shared/auth, shared/errors, shared/events, shared/logging and shared/schemas.
- Does not depend on any other business module.
- Password hashing follows ADR-001. OTP delivery is abstracted by OtpSender; deterministic OTP is dev/test only under ADR-002.
- No dynamic permissions tables in MVP. Roles are the fixed shared enum.

## 7. Test plan and Definition of Done
- Unit tests: password hash/verify, JWT sign/verify, phone normalization, rate limits and role guards.
- D1 integration: registration atomicity, duplicate phone conflict, OTP expiry/attempt lock, session rotation/revocation, block uniqueness.
- Endpoint tests: success and 400/401/403/404/409/422/429 paths where applicable.
- D1 tests use isolated Workers test storage and apply all migrations before each test file.
- DoD: all owned tables are migrated; all public endpoints validate with Zod; auth guards are ordered correctly; outbox events are batched with writes; no cross-module SQL; tests, typecheck, lint, architecture validation and build pass.
