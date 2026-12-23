# AMAL — Safe Repair & Compatibility Blueprint

- Status: design and implementation plan; **not an implementation or release approval**.
- Baseline inspected: `main` at `7a61dad836d7cbe679d11d49d5838fed92f06d1a`; product decisions are being documented in PR #12.
- Scope: backend, D1, Worker operations, customer/artisan experience convergence, admin isolation, media/Reels, ads, jobs, CI/CD and recovery.
- Non-goal: no live production mutation, destructive migration, secret rotation, paid-resource provisioning, or public release as part of this design.

## 1. Safety invariants

1. Production D1 is never a test target. All schema rehearsals, restore tests, synthetic traffic and destructive experiments use local D1 or a disposable isolated database.
2. Never edit or deploy the unrelated Worker named `amel`. The application Worker remains `amal-backend`; staging remains `amal-backend-staging`.
3. No breaking API or schema change in one release. Use expand → dual-compatible application → backfill/verify → contract only after the compatibility window and explicit evidence.
4. No migration drops/renames a live column/table, rewrites all rows, or changes ownership without a reviewed data map, tested backup restore, row-count reconciliation and rollback plan.
5. Deploy immutable commits. CI, staging tests, restore drill and production approval must refer to the same commit SHA.
6. Keep existing customer, artisan and admin URLs alive while the unified user application is built and validated. Route traffic only after parity tests; retain a reversible route switch.
7. Fail closed for auth, roles, permissions, OTP and admin access. A frontend role selector is never an authorization boundary.
8. Feature flags default off for unfinished capabilities. Never expose test OTP, debug codes, test identities or internal endpoints in staging/production.
9. Every background job is bounded, idempotent, observable and safe to retry. Retention deletes require a documented policy and restore evidence.
10. If any gate fails, stop promotion; do not bypass a failing test or mark a backup verified by assumption.

## 2. Evidence-based current-state findings

| Area | Observed repository state | Repair implication |
|---|---|---|
| Frontends | Separate `apps/customer`, `apps/artisan`, `apps/admin` React/Vite apps; customer and artisan apps each own role-specific screens and session loading. | Build one role-adaptive user shell incrementally; keep admin isolated. Preserve existing URLs until parity and cutover. |
| Backend | Hono Worker registers accounts, catalog, customers, artisans, requests, quotes, services, reviews, messaging, notifications and admin modules. | Keep module boundaries and public `index.ts` imports; avoid a big-bang rewrite. |
| D1 | Wrangler defines distinct dev placeholder, staging, production and isolated load-test bindings. | Add environment identity assertions to every migration, restore and test workflow. |
| Authorization | Architecture validator checks protected route middleware order and table ownership. | Extend it to frontend route guards, admin boundaries, environment bindings and migration compatibility. |
| Scheduled work | Worker runs outbox/account/foundation maintenance on five-minute ticks and catalog search maintenance on daily tick. | Add overlap protection, bounded batch metrics and explicit retention tests before altering schedules or cleanup. |
| OTP | ADR-002 explicitly blocks production registration until a real Algeria-capable provider is selected and integrated. | Keep registration fail-closed outside dev/test until provider ADR, delivery callbacks, rate limits and failure tests pass. |
| Outbox | ADR-003 chooses bounded Cron-inline consumption with D1 idempotency; no Queue dependency is approved. | Preserve this model unless measured evidence and a superseding ADR justify changing it. |
| Media | ADR-005 defers uploads/R2 and moderation lifecycle. | Define a new media ADR before implementing Reels uploads; do not add ad-hoc URL fields or ungoverned storage. |
| Backups | ADR-006 requires encrypted independent exports and disposable restore verification; release-readiness docs describe gates and historical status. | Re-check latest successful drill and second-person evidence for the exact release SHA; documentation alone is not proof of recoverability. |
| Delivery | CI, staging/production workflows and Pages deployment workflow exist. | Make commit-SHA, migration, Pages/API origin, CSP/CORS and post-deploy smoke checks explicit promotion gates. |

## 3. Target architecture

### 3.1 User experience and frontend boundary

- One customer/artisan user application with a single authentication/session layer and a server-authorized active role.
- Customer mode: Instagram-inspired feed, Stories, vertical Reels, profiles, follow, reactions, comments, sharing, discovery, messaging and service requests.
- Artisan mode: Facebook-inspired professional feed, text/photo/video posts, albums, professional profile/page, reactions, comments, sharing, communities where useful, messaging, leads and service management.
- A user holding both roles can switch modes without creating a second account. The server validates role membership on every protected operation.
- Admin stays a separate app, separate route surface, separately authorized permissions, and is never exposed through the public role switch.
- Shared packages own API client, session lifecycle, schemas, design tokens and reusable accessible components. Feature screens remain separated by domain to prevent a monolithic App component.
- Keep old customer/artisan apps deployable as rollback targets until the new shell passes customer + artisan E2E parity and operational checks.

### 3.2 Backend and data ownership

- Preserve Hono modular monolith and explicit module public interfaces.
- A module owns its tables and repository writes; cross-module communication uses public service APIs/events, not direct SQL into another module's tables.
- Shared infrastructure owns outbox, inbox, idempotency and cross-cutting event primitives.
- Keep API v1 backward compatible during frontend migration. Additive response fields and endpoints first; deprecate only with usage evidence and a documented window.
- Enforce idempotency for create/payment-like/quote/accept/message submission paths where retries can duplicate effects.
- Model content, media metadata, moderation, ads and job postings as separate bounded domains; commercial ads must never be confused with organic posts or job listings.

### 3.3 Data and environment boundaries

- Environment map: local/dev → isolated local D1; CI → ephemeral/local D1; load tests → `amal-loadtest-2026`; staging → `amal-staging`; production → `amal-production`.
- Workflows must assert database UUID + expected environment before any write. A mismatch exits before migration/deploy.
- Migrations are additive and forward-compatible first. Backfills are resumable, keyset-paginated, rate-limited and observable.
- D1 FTS5 is derived data: rebuild from canonical catalog records after restore/backfill; never treat the virtual table as the authoritative data source.
- Backups: encrypted export, hash verification, key separation, restore to disposable D1, integrity + foreign-key + migration-history + row-count + FTS5 checks, independent reviewer sign-off.

## 4. Repair workstreams and order

### W0 — Freeze and baseline (first; read-only)
- Capture main SHA, open PRs, workflow results, deployed Worker versions, Pages deployment IDs, D1 migration histories and current health checks.
- Snapshot current config and verify all environment bindings; do not read or print secrets.
- Inventory API routes, module ownership, frontend routes, scheduled triggers, feature flags and current data volumes.
- Produce a risk register with owner, evidence, severity, dependency and rollback method.
- Exit: baseline report is reproducible and no environment ambiguity remains.

### W1 — Release and environment safety
- Add a shared environment guard to migration/deploy scripts: expected environment, exact D1 UUID, expected Worker name and commit SHA.
- Make migration step fail if the binding is missing, points to a wrong UUID, or the target is production outside the protected production workflow.
- Separate schema migration from Worker deployment in the workflow report; record applied migration list and pre/post schema fingerprints.
- Ensure production requires protected Environment approval, successful same-SHA restore drill and successful staging acceptance.
- Add Pages deployment checks for correct app build, API origin, CORS allowlist, CSP, security headers and rollback deployment IDs.
- Exit: negative tests prove wrong environment/UUID/Worker cannot proceed.

### W2 — Database compatibility and recovery
- Review all existing migrations, foreign keys, unique constraints, indexes, ownership map and D1 query patterns.
- Add a migration linter: no destructive DDL in ordinary release migrations; require explicit reviewed exception and migration-specific backup/restore evidence.
- Add expand/contract templates and migration tests against both empty schema and a copy of prior schema with representative rows.
- Test resumable backfills, duplicate/retry behavior, concurrent updates and rollback by deploying the previous Worker against the expanded schema.
- Rehearse independent encrypted restore in a disposable database and compare migration ledger, integrity, foreign keys, canonical row counts and FTS5 rebuild.
- Exit: restore drill passes and previous Worker remains compatible with expanded schema.

### W3 — Backend correctness and authorization
- Add route inventory tests: each protected route has auth → role → permission → input validation in the enforced order.
- Add cross-role matrix tests for customer, artisan, dual-role, anonymous and admin users; test IDOR and cross-tenant reads/writes.
- Add concurrency/idempotency tests for quote submission/decision, service transitions, message sends, refresh-token rotation and notification consumption.
- Add bounded-query and pagination tests; verify indexes with representative query plans.
- Add failure injection for D1 errors, retry exhaustion, malformed events and duplicate scheduled invocations.
- Exit: module tests + workflow tests + architecture validator pass; no unauthorized path succeeds.

### W4 — Jobs, events and maintenance
- Preserve ADR-003 Cron-inline outbox design until load/latency evidence proves it insufficient.
- Verify unique event IDs, atomic notification insert + published transition, bounded batch size, retry count, DLQ movement and replay procedure.
- Add explicit metrics for pending age, published count, failure count, DLQ count and execution duration without logging message bodies or secrets.
- Audit every retention deletion in `maintenance.ts`; document table, retention reason, legal/product requirement, batch limit, and recovery implication. Test exact cutoff boundaries and DLQ replay before changing any retention.
- Add overlap/concurrency safeguards if scheduled execution can overlap; ensure repeated invocation is harmless.
- Exit: duplicate run and partial failure tests prove no duplicate notification and no silent event loss.

### W5 — OTP and account lifecycle
- Keep OTP disabled outside dev/test until an Algeria-capable provider is chosen and a superseding ADR is approved.
- Provider validation: Algeria delivery, sender identity, delivery receipts/callback authentication, pricing, data processing, timeouts, retries and outage behavior.
- Implement per-phone, per-IP and per-device limits, attempt caps, cooldown, anti-enumeration responses, expiry and one-time use.
- Remove all debug-code exposure from non-dev/test builds; tests assert the response schema contains no debug code in staging/production.
- Test registration, verify, resend, login, refresh rotation, logout, block/disable and recovery paths.
- Exit: provider delivery and abuse-control evidence exists; otherwise registration remains closed.

### W6 — Unified user application and visual parity
- Create a new shared user shell without deleting either existing frontend.
- Extract shared auth/session/API/navigation primitives first; then move customer and artisan experiences behind role-specific route/layout modules.
- Add active-role switch based on server-provided roles; persist preference only as a UX hint, never as authority.
- Implement customer Instagram-like feed/Reels/Stories and artisan Facebook-like professional feed as separate feature surfaces over shared content APIs.
- Keep admin build, routing and authorization isolated.
- Cut over only after mobile/desktop accessibility, RTL/Arabic, French, slow-network, refresh/session expiry and full E2E parity pass.
- Exit: customer + artisan acceptance suite passes against staging; old deployments remain available for instant rollback.

### W7 — Media, Reels, ads and jobs (separate governed domains)
- Before media upload: superseding ADR covering object storage, upload authorization, MIME/content inspection, size/duration limits, transcoding, thumbnails, delivery/cache, moderation, reporting, deletion, retention, copyright and orphan cleanup.
- Reels pipeline: upload session → quarantine → validation/transcode → moderation → publish → feed delivery; failed jobs are retryable and idempotent.
- Ads: separate advertiser identity, campaign/budget controls, review/moderation, clear sponsored labels, frequency caps, measurement and audit trail. Never mix ad records into organic post tables without explicit typed separation.
- Jobs marketplace: separate job posts/applications/status lifecycle, expiry, employer identity, moderation and reporting; never treat job listings as paid ads.
- Roll out each domain behind independent flags and schema-compatible APIs.
- Exit: security, moderation, lifecycle, abuse, performance and data-deletion tests pass before public enablement.

### W8 — Observability, performance and operational readiness
- Add structured request correlation IDs across Worker, D1 operations and background events; redact tokens, phone numbers, message bodies and query secrets.
- Configure actionable alert delivery and incident ownership; native logs alone are not an alerting plan.
- Measure real transactional journeys, not only read-only ingress. Include media delivery, feed pagination, search, quote workflow and messaging.
- Run stepped staging load tests with realistic read/write mix, p50/p95/p99, error rate, D1 duration, CPU, queue/outbox age and cost controls.
- Define SLOs, error budgets, capacity limits, rate limits and rollback triggers before production rollout.
- Exit: alerts tested end-to-end; staging load profile meets agreed SLOs without quota/rate-limit exhaustion.

## 5. Safe deployment sequence

1. PR-only change; no production write.
2. CI: frozen dependencies, lint, typecheck, architecture rules, unit/integration tests, E2E, builds, migration compatibility tests.
3. Create encrypted pre-deploy backup; independently verify its hash and key availability.
4. Restore that backup to a disposable database and run integrity, foreign-key, migration-history, row-count and derived-index checks.
5. Deploy additive migrations to staging only; verify expected D1 UUID before and after.
6. Deploy Worker and frontends to staging from the same SHA.
7. Run API smoke, auth/role matrix, customer/artisan/admin E2E, CORS/CSP/security-header checks, background-job tests and realistic load tests.
8. Observe staging for a defined soak window; compare error rates and latency to baseline.
9. Production change requires protected approval and successful restore drill for the exact same SHA. Take fresh encrypted pre-deploy export.
10. Apply only compatible additive migration, deploy Worker, deploy UI using reversible route/flag switch, then run authenticated production smoke with designated safe accounts.
11. Monitor SLOs and errors. If a gate fails, turn off the feature flag or route switch and roll back the Worker/frontend to the previous known-good version. Do not reverse a schema by destructive down-migration; preserve expanded schema and repair forward.
12. Close the change only after post-deploy checks, audit trail, backup artifact and rollback evidence are recorded.

## 6. Stop / rollback triggers

Immediately stop promotion if any of the following occurs:
- Environment, D1 UUID, Worker name or commit SHA mismatch.
- Backup cannot be decrypted/restored or integrity/foreign-key/migration checks fail.
- Any existing user journey regresses, unauthorized access succeeds, or data ownership boundary is violated.
- Error rate, latency, D1 errors, outbox age or resource consumption exceeds the pre-agreed threshold.
- Migration locks/latency or backfill duration threatens normal traffic.
- CORS/CSP breaks the real frontend/API topology.
- OTP test/debug behavior appears outside dev/test.
- Admin surface becomes reachable through a public user route.
- Media moderation/deletion or ads disclosure controls are incomplete.

Rollback order: disable new feature flag/route; revert frontend deployment; revert Worker to previous known-good version; leave additive schema in place; stop/resume backfill safely; reconcile any partial events using idempotency keys and audit records. Database point-in-time restore is a last-resort, explicitly approved recovery action because it can discard writes made after the bookmark.

## 7. Required deliverables before coding each workstream

- Affected files/routes/tables and module owner.
- Current behavior + reproducible failure or measurable risk.
- Compatibility matrix (old app/new API, new app/old API, old Worker/expanded schema).
- Additive migration plan and resumable backfill plan, if needed.
- Automated tests and explicit acceptance thresholds.
- Backup/restore proof and rollback steps.
- Feature flag default and enablement owner.
- Observability and post-deploy verification.
- Reviewer sign-off for security/data/production-impacting changes.

## 8. Initial priority and release gates

| Priority | Work | Release impact |
|---|---|---|
| P0 | Environment/UUID/commit safety; recovery proof; OTP remains closed until provider; admin/auth boundaries | Must pass before any production-facing feature |
| P1 | API/data compatibility, route authorization matrix, maintenance/outbox tests, observability/alerts | Must pass before broad staging acceptance |
| P2 | Unified user shell and customer/artisan UX parity | Must pass before switching public user traffic |
| P3 | Media/Reels, ads and jobs domain ADRs + implementation | Each feature independently gated; no partial public enablement |

## 9. Explicit non-claims

This document is a design blueprint only. It does not mean the repairs have been implemented, that the unified app exists, that OTP is configured, that Reels/media/ads/jobs are live, or that production is ready. A successful CI run, read-only load test or backup export alone does not establish those claims.
