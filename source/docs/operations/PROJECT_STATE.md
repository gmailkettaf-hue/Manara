# AMAL — Canonical Project State

**Last reconciled:** 2026-12-23 (after branch and deployment-governance reconciliation)  
**Repository:** `gmailkettaf-hue/Amel`  
**Default branch:** `main`  
**Authority:** live source and environment evidence first; Constitution v6.15 and accepted ADRs for approved intent. This file is a navigation/status ledger, never a substitute for live verification.

## 1. Product and architecture decisions

- AMAL is a service and artisan marketplace initially targeting Sétif, Algeria.
- Backend: one codebase/Worker application using Modular Monolith + DDD + vertical slices. Each environment has its own D1 database binding named `DB`; dev, staging, production and loadtest databases are isolated. "One Worker" does not mean one shared database across environments.
- Frontend: six independent packages in the monorepo: Core, Customer, Artisan, Reels, Advertising and Admin. Core is presentation/navigation only; apps can also be reached directly. App independence does not require separate Git repositories, Workers or databases.
- Customer and Artisan are separate frontend/product experiences, with shared account/auth contracts. Do not revive the stale "one role-adaptive frontend" note from the 2026-12-22 snapshot.
- Core's approved home is one vertically scrollable page, initially 60% advertising display and 40% application entry points. It does not own business logic.
- Display is a future presentation-only concept, not a seventh implemented frontend: no `apps/display` package was found. Do not claim it exists or create it without a bounded approved scope.
- Reels is an independent product/application. Reels public viewing does not require login. Media storage/transcoding provider and paid services remain deferred pending a separate decision and explicit cost approval.
- Commercial Advertising and Jobs & Recruitment are distinct product domains. Backend Jobs & Recruitment is planned, not implemented in the current module inventory.
- No AMAL BRAIN or MCP transport/endpoints are part of the AMAL v1 product runtime (Decision D-015); internal modules use public TypeScript APIs and Outbox only for asynchronous work. This does **not** prohibit external developer/admin tooling such as GitHub MCP or Cloudflare MCP; those tools operate outside the product runtime and must not be mistaken for an in-product service or deployed AMAL component.
- No production deployment, destructive migration, paid provisioning, secret rotation or production D1 write without the applicable explicit approval and release gates. Never touch the unrelated Worker named `amel`.

## 2. Verified repository inventory (source-tree inspection, 2026-12-23)

### Git branches

- GitHub reports 39 branch refs at the current reconciliation point.
- Protected/core refs: `main`, `dev`, `staging`, `automation/pnpm-lockfile`.
- The other 35 refs are retained by name as **Legacy / Empty**; their HEAD points to the verified empty-tree commit `1cb576051416ecf7472a9750a755c87cc6672b91`. Their prior Git history remains in the repository.
- No branch names were deleted or created in this cleanup. Do not alter the branch list or move the four protected refs without explicit owner direction.

### Frontend packages

| App | Package | Dev script | App-level Vitest script | PWA manifest/SW verified |
|---|---|---:|---:|---:|
| Core | `@amal/core` | yes | no | yes |
| Customer | `@amal/customer` | yes | yes | not found |
| Artisan | `@amal/artisan` | yes | yes | not found |
| Reels | `@amal/reels` | yes | no | not found |
| Advertising | `@amal/advertising` | yes | no | not found |
| Admin | `@amal/admin` | yes | yes | not found |

All six packages have independent build/typecheck scripts. Each frontend now has its own deployment job and production-environment gate, even where two jobs share a workflow file.

### Backend modules

Thirteen implemented module directories were found, each with `module.md` and public `index.ts`:
Accounts, Admin, Advertising, Artisans, Catalog, Customers, Messaging, Notifications, Quotes, Reels, Requests, Reviews and Services.

Constitution §4.1 defines fourteen target domains. The thirteen implemented modules are Accounts, Catalog, Customers, Artisans, Requests, Quotes, Services, Reviews, Messaging, Notifications, Reels, Advertising and Admin. Jobs & Recruitment is the missing fourteenth domain; no `apps/backend/src/modules/jobs` directory or route registration was found. Status: **PLANNED / NOT IMPLEMENTED**. Do not count it as a delivered backend module.

### Workflows and URLs

- Core Pages deployment: `.github/workflows/deploy-frontends.yml`.
- Customer and Artisan have independent deployment jobs in `.github/workflows/deploy-customer-artisan.yml`.
- Reels Pages deployment: `.github/workflows/deploy-reels.yml`.
- Advertising and Admin have independent deployment jobs in `.github/workflows/deploy-advertising-admin.yml`.
- Each of the six frontends has an independent build/deploy/verification job targeting its own Pages project. Some pairs share a workflow file, but not a job or deployment lifecycle. Production jobs require the `production` GitHub Environment.
- Production deploy workflows are manual-dispatch only; ordinary pushes to `main` do not deploy production. The `production` GitHub Environment must be configured with required reviewers to enforce the constitutional manual approval gate. Current expected Pages origins: `amal-core.pages.dev`, `amal-customer.pages.dev`, `amal-artisan.pages.dev`, `amal-reels.pages.dev`, `amal-advertising.pages.dev`, `amal-admin.pages.dev`. These names are configuration targets, not proof of current health or latest deployment.
- Backend CORS source was corrected to include all five app origins (Customer, Artisan, Reels, Advertising, Admin) for staging, production and loadtest in `apps/backend/wrangler.toml`. This source change is **not proof of remote Worker deployment**; production/staging behavior must be verified after an authorized deploy.

## 3. Important verified gaps and contradictions

1. **PWA update parity:** Constitution §3.4 and ADR-009 require safe silent updates for every installable app. Source inspection found a manifest and service worker only in Core. The other five apps do not yet have verified equivalent implementation. The current Core service worker uses a fixed cache name and calls `skipWaiting`; it does not yet meet the full versioned-cache, safe activation and rollback contract. Status: **NOT COMPLETE; release/product requirement remains open**.
2. **Frontend test parity:** Customer, Artisan and Admin declare Vitest coverage scripts. Core, Reels and Advertising do not. Build/typecheck is not a substitute for meaningful app behavior tests.
3. **Jobs & Recruitment:** target domain in Constitution, absent from backend implementation. Requires domain boundaries, data ownership, API, migrations and tests before implementation.
4. **CORS deployment:** Advertising was missing from configured remote allowlists. The repository config includes all five frontend origins. Staging preflight verification passed for Customer, Artisan, Reels, Advertising and Admin, and an untrusted origin was rejected (workflow run 51337069471 on `4841f9bccedafeefb7fe07dadf2521e85e5a4a58`). Production runtime CORS remains unverified until an authorized production Worker deployment and preflight checks.
5. **Core deploy trigger:** shared workspace changes must trigger Core rebuild because Core consumes shared packages. The Core workflow now includes `shared/**` in its path filters.
6. **Operational release gates:** OTP production delivery remains blocked pending an Algeria-capable provider, abuse controls and a superseding ADR. Media provider/paid processing is deferred. Rate limits, external alert delivery and real-user acceptance require current provider evidence; do not infer completion from old notes.

## 4. Canonical references

- Product/architecture authority: `CONSTITUTION.md` (v6.15).
- Independent frontend decision: `docs/decisions/ADR-007-independent-frontend-applications.md`.
- Silent update decision and open acceptance criteria: `docs/decisions/ADR-009-pwa-silent-updates.md`.
- OTP provider gate: `docs/decisions/ADR-002-otp-provider.md`.
- Maintainability gap register: `docs/maintainability-hardening.md`.
- Frontend developer guide: `docs/frontend-development.md`.
- Local setup: `docs/development.md`.
- AI work protocol: `docs/operations/AI_WORK_PROTOCOL.md`.
- Session start: `docs/operations/START_HERE.md`.
- Decision history: `docs/operations/DECISION_LOG.md`.
- Current restart point: `docs/operations/SESSION_HANDOFF.md`.

## 5. Status vocabulary

- **VERIFIED:** current source, test, workflow or provider output directly supports the claim.
- **IMPLEMENTED / NOT VERIFIED:** source exists but required runtime/test evidence is missing.
- **PLANNED:** approved target not implemented.
- **BLOCKED:** a named prerequisite prevents safe progress.
- **UNKNOWN:** evidence is unavailable or stale.

## 6. Next execution order

1. Run CI on the exact latest `main` SHA and fix any failures.
2. Implement and test the shared safe PWA update lifecycle, then enable it in each of the six apps with per-app manifests and update/rollback tests. Do not reuse Core's current service worker unchanged.
3. Add meaningful app-level tests and entry-point E2E smoke tests for Core, Reels and Advertising; verify parity for all six apps.
4. Design Jobs & Recruitment boundaries and implement only after its domain/data/API contract is explicit.
5. Staging CORS is verified for all five app origins; production CORS remains pending an authorized production Worker deployment and the same preflight checks.
6. Configure/verify required reviewers on the `production` GitHub Environment; reconcile observability, edge rate limits, OTP and media-provider release gates using current evidence.

## 7. Safety and non-goals

- No production Worker deployment or production D1 mutation was performed as part of this reconciliation. Staging deployment and disposable-database restore verification were performed through the automatic staging release gate.
- No database schema or migration was changed.
- No paid provider or media service was enabled.
- Do not mark PWA parity, Jobs & Recruitment, OTP, observability or all-app tests complete until evidence exists.

## Identity and invariants

Canonical product and architecture invariants are listed in sections 1 and 7 above; Constitution v6.15 remains authoritative.

## Current blockers

PWA update parity, frontend test parity, Jobs & Recruitment, CORS runtime verification, OTP provider and operational alert/rate-limit evidence remain open as listed in section 3.

## Workstream order

Execute the ordered workstreams in section 6; CI and exact-SHA validation precede release activity.

## State update rule

Update this ledger only from current repository, CI, deployment or provider evidence. Mark source-only changes as unverified until runtime evidence exists.
