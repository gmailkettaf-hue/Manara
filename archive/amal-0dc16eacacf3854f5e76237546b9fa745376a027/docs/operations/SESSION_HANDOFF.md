# AMAL — Session Handoff

> Start every resumed task by checking live `main` HEAD and the latest CI run. This handoff is navigation, not runtime proof.

## Current reconciliation

- **Recorded:** 2026-12-23.
- **Repository:** `gmailkettaf-hue/Amel`; branch `main`.
- **Purpose:** reconcile major contradictions between Constitution v6.15, accepted ADRs, source, workflows and status documentation.
- **Changes committed in this reconciliation:**
  - `CONSTITUTION.md`: clarified one Worker codebase versus isolated per-environment D1 databases; marked Display as a future concept, not a seventh implemented app; recorded the 13 implemented backend modules versus the 14-domain target; corrected the stale current-inventory description in the target repository tree and version reference.
  - `apps/backend/wrangler.toml`: added Advertising Pages origin to staging, production and loadtest CORS allowlists. **Source only; remote Workers not deployed by this edit.**
  - `.github/workflows/deploy-frontends.yml`: shared workspace changes now trigger Core rebuild; comment now states Core is the default entry, not the exclusive way to access apps.
  - ADR-007/ADR-009, Decision Log, Project State, Release Readiness and Maintainability Hardening docs reconciled to live source and explicit evidence labels.
- **Verified source inventory:** six frontend packages; 13 backend modules with public entry points and module docs; Jobs & Recruitment absent; no Display package.
- **Known remaining implementation gaps (not documentation contradictions):**
  1. Only Core has PWA manifest/SW assets, and Core's SW uses a fixed cache key and unconditional `skipWaiting`, not ADR-009's safe versioned cache/rollback contract. Five apps lack verified PWA implementation.
  2. Core, Reels and Advertising lack app-level Vitest scripts; Customer, Artisan and Admin have them.
  3. Resolved documentation contradiction: Customer/Artisan and Advertising/Admin share workflow files but have separate jobs, production gates, build, deploy and verification steps; this satisfies the independent job lifecycle in ADR-007. Separate workflow files are not required by ADR-007.
  4. Staging CORS preflight passed for all five frontend origins and rejected an untrusted origin (run 51337069471, SHA `4841f9bccedafeefb7fe07dadf2521e85e5a4a58`); production CORS remains unverified until an authorized production Worker deployment.
  5. Jobs & Recruitment remains planned; implement only after domain/API/data ownership design.
  6. OTP provider, edge rate limiting, external alert delivery and media provider remain release gates.
- **CI:** AMAL CI run `51340227381` for SHA `52ac08e8583a20b64f1b3a25f5fa0a2db772cf7a` completed successfully, including typecheck, lint, context validation, architecture validation, unit/integration tests, E2E and workspace builds. The scheduled production integration smoke run `51341503783` also completed successfully; this is not permission to deploy or mutate production.
- **Safety:** no D1 schema/data mutation, production Worker deployment, paid provisioning, secrets or unrelated Worker changes were made in this reconciliation.
- **Next action:** complete CI for the latest main SHA, then resolve the remaining PWA and pipeline-independence gaps with tests before any production rollout.

## Canonical references

- `CONSTITUTION.md` — product/architecture authority.
- `docs/operations/PROJECT_STATE.md` — reconciled live inventory.
- `docs/maintainability-hardening.md` — ordered gap register and acceptance criteria.
- `docs/operations/DECISION_LOG.md` — historical decisions plus reconciliation note.
- `docs/operations/AI_WORK_PROTOCOL.md` — evidence and safety protocol.

## Current handoff

Continue the reconciliation from the latest `main` HEAD; validate every change against Constitution v6.15 and record only evidence-backed completion.

**Goal:** eliminate implementation/documentation contradictions and close the highest-priority required gaps without production-risk changes.

**Tests:** inspect the exact-SHA GitHub Actions run; execute typecheck, lint, architecture validation, unit/integration, E2E and workspace builds through CI.

**Next single action:** continue with the unresolved product/implementation gaps in `PROJECT_STATE.md`; do not relabel them as contradictions or complete them without tests and runtime evidence.
