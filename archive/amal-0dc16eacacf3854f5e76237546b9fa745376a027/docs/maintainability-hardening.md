# AMAL — Maintainability Hardening

**Recorded:** 2026-12-23  
**Scope:** repository structure, developer onboarding, module boundaries, frontend independence, PWA update readiness and operational evidence.  
**Rule:** this document records verified implementation gaps; it does not turn target architecture into a claim of completion.

## Current verified structure

- Repository: `gmailkettaf-hue/Amel`; pnpm monorepo.
- Six frontend packages exist: Core, Customer, Artisan, Reels, Advertising and Admin.
- Backend currently contains 13 module directories, each with `module.md` and public `index.ts`: Accounts, Admin, Advertising, Artisans, Catalog, Customers, Messaging, Notifications, Quotes, Reels, Requests, Reviews and Services.
- Constitution §4.1 specifies 14 backend modules and includes Jobs & Recruitment. No `apps/backend/src/modules/jobs` directory was found. Jobs & Recruitment is therefore a documented target, not a verified implemented backend module.
- `scripts/validate-architecture.ts` checks public module entry points, module documentation, selected cross-module import rules, table ownership SQL access, route guard ordering and outbox/batch constraints. It does not prove every business invariant or complete product behavior.
- Unit/component tests are configured for Customer, Artisan and Admin. No app-level test script/config was found for Core, Reels or Advertising in the inspected tree.
- Core has a PWA manifest and service worker, but its current worker uses a fixed cache name and unconditional `skipWaiting`; it does not satisfy ADR-009's versioned-cache, safe-activation and rollback contract. The other five frontend packages did not show their own manifest/service worker in the inspected public directories. Therefore Constitution §3.4's all-app silent-update requirement is not complete.
- The frontend developer guide and local-development guide were reconciled to list all six apps; root scripts provide dev commands for all six.

## Hardening work completed in this pass

- Replaced the stale three-app frontend guide with a six-app inventory and explicit verification caveats.
- Updated local-development instructions to list all six frontend commands.
- Added this audit as the durable maintainability checklist.

## Remaining work — ordered and evidence-based

### H1 — Align architecture inventory
- Decide and implement the Jobs & Recruitment backend module only when its domain scope, ownership, API, migrations and tests are approved; until then mark it planned/not implemented in status reporting.
- Keep the 13 existing modules discoverable from their `module.md` and public `index.ts`.
- Extend architecture validation only for concrete, enforceable rules; avoid brittle text-only checks presented as complete security analysis.

### H2 — Frontend quality parity
- Add meaningful component/interaction tests for Core, Reels and Advertising.
- Add app-specific smoke/E2E coverage for all six entry points and their key user journeys.
- Keep app packages independently buildable; avoid importing sibling app runtime code. Customer+Artisan and Advertising+Admin share workflow files, but each app has its own independent job, production gate, build, deploy and verification. This satisfies ADR-007; splitting the YAML files is optional maintenance, not an architectural requirement.

### H3 — PWA update parity (release blocker for the stated product requirement)
- Implement a manifest and versioned service-worker strategy for each installable app, not just Core.
- Use build-versioned caches, atomic precache/install, safe activation, cleanup of obsolete caches, and rollback behavior.
- Protect in-progress user work and avoid forced reload during active mutations.
- Verify all six apps with automated tests for update available, successful activation, failed install retaining old version, and cache cleanup.
- Do not claim silent updates are complete until each app has evidence.

### H4 — Operational readiness
- Keep OTP fail-closed until a real Algeria-capable provider and abuse controls are selected and verified.
- Configure and test edge rate limits, external alert delivery and incident ownership.
- Run real-user acceptance tests and record exact URLs, build SHAs, workflow runs and rollback targets.

## Acceptance criteria for maintainability

- A new developer can install, run, test and build every workspace using only the repository guides.
- Every implemented backend module has a documented public entry point; every cross-module dependency uses that public API.
- Architecture CI rejects known ownership/boundary violations.
- Every frontend has build/typecheck and meaningful tests appropriate to its behavior.
- Every installable app meets Constitution §3.4 with automated update/rollback evidence.
- Project state and handoff documents match the live default branch and identify planned, implemented, verified and blocked work separately.
- No production, data, paid-service or secret change is inferred from a successful build.

## Status labels

- **VERIFIED:** supported by current source, workflow or provider evidence.
- **IMPLEMENTED / NOT VERIFIED:** code exists; required execution evidence is missing.
- **PLANNED:** approved target not implemented.
- **BLOCKED:** cannot proceed until a named prerequisite is resolved.
- **UNKNOWN:** not inspected or evidence is insufficient.
