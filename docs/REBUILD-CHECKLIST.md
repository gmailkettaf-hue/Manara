# Independent AMAL reconstruction acceptance checklist

A reconstruction is complete only when all applicable checks below have evidence. A successful script exit alone is insufficient.

## A. Source integrity

- [ ] Eligible source files are present in the Manara local archive.
- [ ] The local archive reconciles against `archive/metadata/SOURCE-TREE.json`.
- [ ] `node scripts/verify-archive.mjs --write` verifies every file and generates SHA-256 records.
- [ ] Every excluded file has a documented reason and a safe replacement plan.
- [ ] Reconstruction does not clone or contact the original AMAL repository.

- [ ] The Manara manifest parses and its pinned SHA is a full commit SHA.
- [ ] The checked-out AMAL `HEAD` exactly matches the manifest SHA.
- [ ] The Constitution version and all mirrored ADRs match that source commit.
- [ ] No moving branch name is used as the reproducibility pin.

## B. Local code reconstruction

- [ ] Node.js 22 and pnpm 9.15.0 are used.
- [ ] Frozen dependency installation succeeds.
- [ ] TypeScript project references pass.
- [ ] ESLint passes.
- [ ] Architecture validation passes.
- [ ] Every configured unit/integration test passes.
- [ ] Every frontend app builds.
- [ ] Backend Wrangler dry-run builds pass for configured environments.
- [ ] Build logs and tool versions are retained as CI artifacts or release evidence.

## C. Application coverage

- [ ] Core navigation and advertising presentation.
- [ ] Customer registration/authentication and customer journeys.
- [ ] Artisan workspace and service workflows.
- [ ] Reels upload, processing, moderation, feed and interactions.
- [ ] Advertising campaign/inventory and billing-related workflows as implemented.
- [ ] Admin access control, moderation and audit trail.
- [ ] Jobs & Recruitment only after its missing backend module and UI/API implementation are delivered.

## D. Data integrity

- [ ] All SQL migrations apply to a new disposable local database.
- [ ] Migration order and migration ledger are verified.
- [ ] Referential integrity and ownership rules are tested.
- [ ] Backup and restore are rehearsed against disposable databases.
- [ ] No production data is needed for local reconstruction.

## E. Security and operations

- [ ] Server-side authorization is tested for every privileged route.
- [ ] CORS is checked for every deployed frontend origin.
- [ ] Rate limits and OTP abuse controls are tested.
- [ ] Production OTP provider is approved and verified before enabling registration.
- [ ] Logs, error sink and incident alert delivery are configured and tested.
- [ ] Media storage/transcoding provider and cost are approved before enabling paid media workflows.
- [ ] PWA update/rollback tests pass for every installable app.
- [ ] Secrets are provisioned separately and never stored in Git.

## F. Hosted deployment (separate owner approval)

- [ ] Correct Cloudflare account, Worker, Pages and D1 resources are identified.
- [ ] Staging is isolated from production.
- [ ] Backup/restore evidence and migrations are current.
- [ ] Environment approvals and release gates pass.
- [ ] Smoke tests pass against the exact deployed commit.
- [ ] Rollback target is known and tested.

## Completion declaration

A maintainer may declare **source reconstruction complete** after A–D pass.

A maintainer may declare **operationally ready** only after E passes.

A maintainer may declare **production release ready** only after F passes with explicit owner authorization.

Never collapse these three different statuses into one "complete" label.
