# AMAL deployment and recovery runbook

This runbook records operational controls remaining after the backend launch. The production Worker is live; this document does not declare the full marketplace/frontend launch complete.

## GitHub Actions configuration

In repository Settings → Secrets and variables → Actions:

### Repository secrets
- `CLOUDFLARE_API_TOKEN`: create a Cloudflare API token scoped to the AMAL account with the minimum Workers Scripts deployment and D1 read/write permissions required by Wrangler. Do not paste the token into issues, commits, chat, or workflow logs.
- `AMAL_STAGING_JWT_SECRET`: unique random secret, at least 32 characters.
- `AMAL_PRODUCTION_JWT_SECRET`: a different unique random secret, at least 32 characters.

### Repository variables
- `CLOUDFLARE_ACCOUNT_ID`: the account ID already recorded in the connected Cloudflare setup.
- `AMAL_STAGING_BACKUP_VERIFIED`: keep unset/false until the staging restore drill below passes.

### Production Environment
Under Settings → Environments → production:
- Add `AMAL_PRODUCTION_BACKUP_VERIFIED` as an environment variable only after the production restore drill passes.
- Add at least one required reviewer and enable prevention of self-review where available.
- Keep the production JWT secret scoped to the production Environment if the workflow is later adjusted to use environment secrets; currently the workflow reads the repository secret named above.

Never set either backup verification variable to true merely to bypass the gate.

## Staging backup restore drill (required before staging deploy)

1. Preserve the delivered encrypted archive and store its decryption key separately. Do not put the key in GitHub, the repository, or the archive itself.
2. Have a second person independently verify the archive SHA-256 against the recorded value and confirm they can access the separately stored key.
3. Create a disposable D1 database in the same jurisdiction; never use the live staging or production database as the restore target.
4. Decrypt only in a controlled local workspace and confirm the SQL files are readable. Keep plaintext exports out of GitHub and shared artifacts.
5. Replay migrations `0001`–`0013` from the exact source commit recorded with the backup, then import the logical data export into the disposable database. The delivered export excludes the FTS5 virtual table because Cloudflare's native export path rejected that virtual table; recreate it through the migrations.
6. Verify SQLite integrity, migration records, category/service counts, foreign-key consistency and representative application queries.
7. Record the restore target, source commit, archive hash, reviewer, date, observed counts and any deviations in an access-controlled operations record.
8. Only after the second person signs off may the staging backup verification variable be set to `true`. Repeat the process independently for production before setting the production variable.

## Staging deployment acceptance

After the repository secret/variables and restore gate are ready:
1. Merge a CI-verified change to `main`; the staging workflow starts automatically after successful AMAL CI.
2. Confirm the deploy step actually runs (not a warning/skip).
3. Confirm the workflow's post-deployment HTTP health check passes at `https://amal-backend-staging.wissal-algeria.workers.dev/health`.
4. Verify D1 binding points to `amal-staging`, expected APP_ENV is `staging`, and scheduled triggers are present.
5. Run API integration/smoke checks with non-production data. Registration/OTP remains blocked until ADR-002's Algerian SMS provider is implemented; the deterministic development OTP must not be enabled in staging.

## Production backend already deployed

The production Worker `amal-backend` is deployed at `https://amal-backend.wissal-algeria.workers.dev`. The deployment workflow created a fresh encrypted pre-deployment backup, deployed the Worker, installed the production JWT secret and passed the live `/health` check. The production D1 database was not restored or data-mutated by that launch. The independent Worker `amel` was not modified.

The production restore workflow is the workflow that performed the deployment: its `deploy-production` job depends on a successful disposable-D1 `restore-drill` and uses the GitHub `production` Environment. The separate `deploy-production.yml` workflow is manual-only and is not the historical launch record.

## Remaining before full marketplace launch

- The three frontend builds passed, but deployment was blocked because the GitHub Actions Cloudflare API token lacks Pages deployment permission (Cloudflare API error 10000). Add `Cloudflare Pages: Edit` to the token stored as `CLOUDFLARE_API_TOKEN` in GitHub Actions, preserving Workers Scripts and D1 permissions, then rerun `.github/workflows/deploy-frontends.yml`.
- Custom domains are not configured because this Cloudflare account currently has no zones. Exact Pages origins are committed in the Worker CORS allowlist and will become active after the pending Worker deployment; do not use wildcard origins.
- Verify production CSP and HSTS against the actual hosted frontend/API topology.
- Configure Cloudflare Edge rate-limit rules, external log export and alert delivery. Native Worker observability and query-string redaction are enabled.
- Select and implement an Algeria-capable SMS/OTP provider through a superseding ADR-002. Do not enable the development OTP in staging or production.
- Run production API smoke checks for API version and anonymous denial, then authenticated workflow acceptance using safe test accounts.
- Verify alerts, incident ownership and recovery contacts.

Never use the unrelated Worker `amel` as the AMAL production service.
