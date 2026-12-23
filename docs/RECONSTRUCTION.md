# Reconstructing AMAL from Manara

## 1. What this procedure guarantees

The bootstrap script checks out one exact AMAL Git commit, confirms its SHA, installs dependencies from the committed lockfile, and runs the verification commands defined by that source snapshot. This makes the source input deterministic.

It does **not** guarantee bit-for-bit identical build artifacts across every operating system or reproduce third-party infrastructure state. The project depends on external runtimes and services that are deliberately not embedded in Git.

## 2. Prerequisites

- Git
- Bash on Linux, macOS, or Windows Subsystem for Linux
- Node.js 22
- Corepack
- Internet access to GitHub and the package registries

## 3. One-command reconstruction

From a clone of Manara:

```bash
chmod +x scripts/rebuild-amal.sh
./scripts/rebuild-amal.sh
```

Optional target directory:

```bash
./scripts/rebuild-amal.sh ../amal-rebuilt
```

To checkout and install without running checks:

```bash
MANARA_RUN_CHECKS=0 ./scripts/rebuild-amal.sh
```

The script refuses to overwrite a non-empty target. It checks out the pinned SHA in detached-HEAD mode, so it does not depend on whatever happens to be at AMAL's `main` branch in the future.

## 4. Manual equivalent

```bash
git clone https://github.com/gmailkettaf-hue/Amel.git amal-source
cd amal-source
git checkout --detach 0dc16eacacf3854f5e76237546b9fa745376a027
corepack prepare pnpm@9.15.0 --activate
corepack pnpm install --frozen-lockfile
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm validate:arch
corepack pnpm test
corepack pnpm build
```

## 5. Local development

Read the pinned source's `docs/development.md` and `docs/frontend-development.md` before starting.

- Backend: `corepack pnpm dev:backend`
- Core: `corepack pnpm dev:core`
- Customer: `corepack pnpm dev:customer`
- Artisan: `corepack pnpm dev:artisan`
- Reels: `corepack pnpm dev:reels`
- Advertising: `corepack pnpm dev:advertising`
- Admin: `corepack pnpm dev:admin`

Run the backend and the frontend under test in separate terminals. The project uses local Wrangler/D1 development; do not point local tests at staging or production.

## 6. Environment configuration and secret handling

The source contains `apps/backend/.dev.vars.example`. Copy it to `apps/backend/.dev.vars` only for local development and populate it with a fresh local-only secret. The real `.dev.vars` file must never be committed.

Never place any of the following in Manara or source control:

- Cloudflare API tokens, account identifiers that grant access, Worker secrets, JWT signing secrets, private keys, passwords, OTP values.
- Production database exports, customer data, artisan personal data, logs containing credentials, or private user content.
- Values in `VITE_*` variables that are secret; Vite embeds those values in browser bundles.

A contributor who needs hosted staging or production access must receive separately scoped authorization from the system owner. Manara intentionally contains no credentials and grants no access.

## 7. Database reconstruction

The pinned source contains ordered SQL migrations under `apps/backend/migrations/`. For a local rebuild, use the project's Wrangler local development workflow and its local D1 database.

For a new non-production environment:
1. Create a separately authorized, isolated D1 database.
2. Confirm the target environment and database identity before any migration.
3. Apply migrations in order using the source repository's Wrangler configuration.
4. Verify the migration ledger and schema.
5. Test backup and restore against a disposable database.

Never use production D1 for tests, restore rehearsals, load tests, or schema experiments. Never copy production data into Manara.

## 8. External services not reproduced by source checkout

The following require separate configuration and explicit authorization: Cloudflare account, Workers, D1 instances, Pages projects, DNS and custom domains, GitHub Actions secrets/environments, JWT secrets, OTP/SMS provider, media storage/transcoding provider, alerting/log sinks, and production backup storage.

The source snapshot intentionally defers paid media-provider selection and keeps production OTP registration fail-closed until an approved provider and abuse controls are implemented. See the pinned Constitution, ADRs, and known-gaps register.

## 9. Release and production safety

The bootstrap script is local-only. It has no deploy command and must remain that way.

Production deployment is a separate owner-controlled operation. Before any release, re-check the current AMAL default branch, target commit, migration state, backup/restore evidence, environment approvals, smoke tests, CORS, and rollback target. Historical deployment notes are not proof of present health.

## 10. Updating the reconstruction pin

When AMAL changes:
1. Inspect the new AMAL commit and read its Constitution, state ledger, ADRs, workflows, migrations, and package manifests.
2. Update `amal-rebuild.json` with the exact new commit SHA and snapshot date.
3. Reconcile the app/module/migration inventory and the known-gaps register.
4. Run the bootstrap script against a clean target.
5. Review the Manara diff and commit the updated pin only after the reconstruction checks complete.

Do not use a moving branch name as the reconstruction source.
