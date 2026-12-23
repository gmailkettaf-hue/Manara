> **Current-state reconciliation — 2026-12-23:** This document contains historical release snapshots and older workflow/coverage evidence. Do not treat older statements below as current unless re-verified against the live default branch and provider. The current implementation inventory and unresolved gates are in [PROJECT_STATE.md](operations/PROJECT_STATE.md) and [maintainability-hardening.md](maintainability-hardening.md). Current verified gaps include: Jobs & Recruitment backend module absent; PWA manifest/service-worker parity absent in five apps and Core's current fixed-cache SW does not meet ADR-009; app-level Vitest scripts absent in Core, Reels and Advertising; production CORS source now includes Advertising but remote runtime is not yet verified. Historical CI run IDs and deployment notes below remain historical evidence only.

# AMAL release-readiness gate

This checklist distinguishes the deployed backend from full product readiness. The AMAL production Worker is deployed and its live `/health` check passed. Production D1 is bound to the Worker and was not restored or data-mutated during deployment. All six React/Vite frontends have Cloudflare Pages projects. On 23 Dec 2026, production deployments for Core, Advertising and Admin completed successfully and their workflow URL checks passed; Customer, Artisan and Reels also have production deployments. Core's latest build now embeds the Advertising destination. The earlier Pages permission failure is historical and is no longer blocking deployment. OTP delivery remains intentionally deferred by ADR-002, so public registration/verification is not production-ready.

## Staging status and remaining controls

- [x] Provision remote D1 databases for staging and production in the EU jurisdiction and configure their real UUIDs in the corresponding Wrangler environments. The local development placeholder remains intentionally isolated.
- [x] Apply all 13 repository migrations to the remote staging database, record them in `d1_migrations`, and verify the schema. The same initial schema and migration history were also applied to the new production database.
- [x] Staging Worker deployed; health, API version and anonymous-access smoke checks passed in the staging deployment workflow.
- [x] Staging JWT secret installed in the Worker.
- [x] Exact `CORS_ALLOWED_ORIGINS` for the four Pages production origins (Customer, Artisan, Reels, Admin) are committed in the staging and production Wrangler environment configuration. The new Worker deployment must complete before the live CORS policy is considered active.
- [ ] **Deferred by product decision (21 Dec 2026):** select and integrate a real Algerian SMS/OTP provider in a later phase. The deterministic `000000` sender remains restricted to `dev` and `test`; registration and OTP requests must fail closed in staging until delivery is configured.
- [ ] Configure Cloudflare Edge rate-limit rules for OTP requests, OTP verification and login as specified in Constitution §5.3.
- [x] Cloudflare native Worker observability, invocation logs and real-time issues are enabled for staging and production; query strings are redacted. [ ] An external logs/error sink and alert delivery remain unconfigured.
- [x] Encrypted staging and production backup/restore automation exists; isolated disposable-D1 restore drills passed. Continue retaining encrypted pre-deployment backup artifacts.
- [ ] Build each frontend with the staging API origin in `VITE_API_BASE_URL` when the API is cross-origin; otherwise route `/api/*` to the Worker on the same origin.
- [ ] Verify staging CSP and security headers against the real frontend and API origins.

## Production backend status

- [x] Production Worker `amal-backend` deployed; live `/health` returned `{"ok":true,"service":"amal-backend"}`.
- [x] Production D1 binding configured as `amal-production`; production data was not restored or mutated by the deployment.
- [x] Fresh encrypted pre-deployment production backup was created and uploaded by the deployment workflow.
- [x] The production backup restore drill passed against a disposable EU D1 database; the live production database was not used as the restore target.
- [x] Expanded production API smoke checks passed in the successful production restore/deploy workflow: health, API version and anonymous access denial (401).
- [x] Created Cloudflare Pages projects for all six frontends: `amal-core.pages.dev`, `amal-customer.pages.dev`, `amal-artisan.pages.dev`, `amal-reels.pages.dev`, `amal-advertising.pages.dev`, and `amal-admin.pages.dev`.
- [x] Production deployments are active for all six projects. On 23 Dec 2026, Advertising and Admin were deployed together by `.github/workflows/deploy-advertising-admin.yml`; Core was redeployed by `.github/workflows/deploy-frontends.yml` with `VITE_ADVERTISING_APP_URL` configured. Both workflows completed their live URL checks successfully. Customer, Artisan and Reels already had successful production deployments.
- [x] Added exact Pages production origins to the staging and production Worker CORS allowlists. Custom domains remain unconfigured because the connected Cloudflare account has no zones.
- [ ] Configure and verify Edge rate limits, external log export and alert delivery. Cloudflare native observability with query-string redaction is already enabled.
- [ ] Select and implement an Algeria-capable SMS/OTP provider under a superseding ADR-002. Registration/OTP must remain unavailable outside dev/test until then.
- [ ] Complete real-user end-to-end acceptance, alert delivery and incident ownership before describing AMAL as a fully launched marketplace.

The backend Worker launch is complete; full marketplace/product launch is not yet established.

## Deployment automation

- `.github/workflows/deploy-staging.yml` listens for a successful `AMAL CI` run on `main`, checks out the exact verified commit, installs the frozen lockfile, and deploys the `staging` Wrangler environment. It then installs the staging `JWT_SECRET` as a Worker secret.
- Staging requires GitHub Actions secret `CLOUDFLARE_API_TOKEN`, repository variable `CLOUDFLARE_ACCOUNT_ID`, secret `AMAL_STAGING_JWT_SECRET`, and repository variable `AMAL_STAGING_BACKUP_VERIFIED=true` after ADR-006's independent encrypted export and restore rehearsal. If any is missing, deployment is explicitly skipped with a warning; CI success alone does not claim a deployment.
- Production deployment was executed by the `deploy-production` job gated behind a successful `restore-drill` job in `.github/workflows/production-restore-drill.yml`, targeting the GitHub `production` Environment. The separate `.github/workflows/deploy-production.yml` remains manual-only and must not be mistaken for the workflow that performed the launch.
- Configure at least one required reviewer and prevent self-review in GitHub Settings → Environments → production before using the production workflow. The repository connection available here cannot configure GitHub Environment protection or write GitHub Actions secrets.
- The backend build now performs Wrangler dry-run packaging for the base, staging, and production configurations, so environment-specific config errors are caught by CI.
- SMS/OTP integration is explicitly deferred by product decision (21 Dec 2026). OTP remains intentionally unavailable outside `dev/test`. Staging and production user registration/OTP flows cannot be released until ADR-002 selects and implements a real Algerian SMS provider. No provider or credentials were invented.

## Cloudflare provisioning completed

- Staging database: `amal-staging` (EU jurisdiction).
- Production database: `amal-production` (EU jurisdiction).
- Both databases contain the 13 migrations currently in `apps/backend/migrations/`; `d1_migrations` records all 13 filenames.
- `apps/backend/wrangler.toml` now has separate `staging` and `production` environments with isolated `DB` bindings, `APP_ENV` values and the configured five-minute Outbox Cron plus daily maintenance Cron.
- The existing Cloudflare Worker named `amel` was inspected and deliberately left untouched: it is not the repository's configured `amal-backend` Worker and has no D1 binding.
- The staging Worker `amal-backend-staging` and production Worker `amal-backend` have since been deployed and health-checked. The unrelated Worker `amel` remains untouched.
- Six Pages projects are configured. Their latest production deployments are active; the Advertising/Admin and Core workflows completed successful build, deploy and live URL verification on 23 Dec 2026.

## Initial D1 backup snapshot

- Cloudflare Time Travel bookmarks were successfully retrieved for both remote databases.
- The live-row inventory was checked in both environments: 13 migration records, 12 service categories and 24 service items; all other application tables and the FTS5 virtual table contained zero rows.
- An environment-specific logical SQL data export was generated for each database and encrypted with AES-256-GCM. The encrypted archive and decryption helper were delivered separately; keep the encryption key stored separately from the archive.
- The D1 export API's standard import-compatible format rejects the FTS5 virtual table, so the delivered logical export relies on replaying migrations `0001`–`0013` from the recorded source commit before importing the data rows.
- The automated staging and production restore drills now restore encrypted backups into disposable D1 databases, verify integrity/foreign keys/schema and rebuild FTS5. They do not mutate the live databases. The workflows do not by themselves constitute a second-person sign-off for the original manually delivered archive.

## Implemented repository checks

The CI workflow runs dependency installation, TypeScript project typechecking, ESLint, architecture validation, unit/integration coverage, Playwright browser installation, E2E tests and workspace builds.

### Frontend coverage gate — passed

The final verified CI run on `main` (commit `c208e907ef196740fd83f8b308ddd895f40951c8`, run `50864349255`) completed successfully. Istanbul reports show all three frontends meet the Constitution's 100% thresholds for statements, branches, functions and lines, including their application entrypoints:

| Application | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| Customer | 100% | 100% | 100% | 100% |
| Artisan | 100% | 100% | 100% | 100% |
| Admin | 100% | 100% | 100% | 100% |

Coverage includes all TypeScript and TSX source under each frontend `src` directory; test files are excluded. DOM behavior tests and entrypoint bootstrap tests run under Vitest/jsdom. The 100% gate is enforced by numeric Vitest/Istanbul thresholds and passed in the final main-branch CI run.

The CI run validates repository code. It does not provision Cloudflare resources or prove a remote release.

Playwright E2E coverage is split across the customer, artisan and admin applications, including customer artisan search and artisan phone-verification registration. These E2E tests validate browser workflows but do not increase Vitest/Istanbul unit-test coverage.

The backend workflow integration test covers the request → quote → service → review lifecycle, participant-only messaging, notification read operations, and moderation authorization. It also verifies notification recipients for quote submission, quote decisions, service creation and service status changes, rejects a second quote from the same artisan for the same request, and checks that an unrelated account cannot read a conversation or mark another participant's notification as read. Messaging is checked from both customer and artisan sides. Accounts route tests cover refresh-token rotation, rejection of reused tokens, and concurrent refresh attempts where only one rotation may succeed.

A successful CI run validates repository code; it does not provision Cloudflare resources or prove a remote release. The staging Worker was successfully deployed and smoke-tested in run `50943493526` on commit `2a8078b3ea210a326a21b519bb3114a02d1b84fb`. Subsequent CORS configuration changes are committed but await the latest successful CI → staging restore → staging deploy → production restore/deploy chain. The most recent CI run on commit `c6297dad4327676a881cd8b3f111819aa4388092` was still in progress at the last check.
