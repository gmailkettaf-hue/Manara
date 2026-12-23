# AMAL D1 Backup and Restore Runbook

## Backup automation

The repository contains:
- `.github/workflows/d1-backup.yml`: daily encrypted exports of staging and production, plus manual dispatch.
- `scripts/backup-d1-encrypted.sh`: target allowlist, remote database version check, table discovery, SQL export, encryption, and SHA-256 sidecar.
- `scripts/d1-backup-crypto.mjs`: streaming AES-256-GCM encryption/decryption with an authenticated file header and a self-test.
- `scripts/rebuild-catalog-search-fts.sql`: deterministic rebuild of the derived FTS5 index after restore.

The backup workflow uploads only `.sql.amal.enc` files and their SHA-256 sidecars. Artifacts expire after 30 days. Plaintext SQL is created only in the ephemeral Actions runner workspace and is deleted immediately after successful encryption. Do not add plaintext SQL, the encryption key, or decrypted exports to Git.

Cloudflare D1's import-compatible export does not support virtual tables. The backup script therefore discovers and exports all ordinary tables while excluding the derived `catalog_search_fts` virtual table and its shadow tables; it does not drop or alter anything in staging or production. The canonical catalog data is preserved in `service_categories` and `service_items`. After restoring, rebuild the derived FTS5 index with `scripts/rebuild-catalog-search-fts.sql`.

## Required GitHub configuration

Configure the following repository-level Actions settings:

| Name | Type | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | Least-privilege Cloudflare token with D1 access needed to inspect and export the two databases |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | Cloudflare account containing AMAL D1 |
| `AMAL_BACKUP_ENCRYPTION_KEY` | Secret | Exactly 64 hexadecimal characters (32 random bytes), used by AES-256-GCM |

Generate the encryption key in a trusted local terminal with:

```sh
openssl rand -hex 32
```

Store the output directly as the GitHub Actions secret `AMAL_BACKUP_ENCRYPTION_KEY`. Never paste it into a chat, commit it, print it in CI logs, or store it in a repository variable. Keep a separately secured recovery copy; losing the key makes retained encrypted backups unrecoverable.

The workflow uses the existing Wrangler configuration and targets only the explicit pairings `staging/amal-staging` and `production/amal-production`. It rejects a D1 database unless Wrangler reports the production storage version.

## Restore drill — required before opening a release gate

1. Download one encrypted artifact from the GitHub Actions run and verify its SHA-256 sidecar with `sha256sum -c <file>.sha256`.
2. In a trusted, isolated operator environment, provide `AMAL_BACKUP_ENCRYPTION_KEY` through a protected environment variable and decrypt the archive:
   `node scripts/d1-backup-crypto.mjs decrypt <backup.sql.amal.enc> <backup.sql>`.
3. Run a local SQLite integrity check on the decrypted export:
   ```sh
   sqlite3 amal-restore-check.sqlite < backup.sql
   sqlite3 amal-restore-check.sqlite "PRAGMA integrity_check;"
   sqlite3 amal-restore-check.sqlite "PRAGMA foreign_key_check;"
   ```
   `integrity_check` must return `ok`; `foreign_key_check` must return no rows.
4. Restore the SQL into a disposable D1 database named `amal-restore-test` using `wrangler d1 execute amal-restore-test --remote --file=<absolute-path-to-backup.sql>`. Never import it into staging or production as part of a rehearsal.
5. Recreate the derived FTS5 virtual table and its contents:
   `pnpm --filter @amal/backend exec wrangler d1 execute amal-restore-test --remote --file=../../scripts/rebuild-catalog-search-fts.sql`.
6. Compare the restored schema and migration history with the source export. Run `PRAGMA foreign_key_check` on the disposable D1, verify the FTS5 virtual table and its indexes, and run representative read-only application queries. Cloudflare may reject remote `PRAGMA integrity_check` with `SQLITE_AUTH`; that rejection is not a passing result, which is why the local SQLite check is required.
7. Record the artifact digest, source database, restore target, command results, table/index counts, migration count, and reviewer. A second person must review the evidence.
8. Only after the restore drill passes may an authorized operator set `AMAL_STAGING_BACKUP_VERIFIED=true` or `AMAL_PRODUCTION_BACKUP_VERIFIED=true` in the matching GitHub Actions variables. Do not set either flag based only on a successful export.

## Safety

- The automated backup workflow does not restore, mutate, or delete any D1 database.
- Deployment workflows create and upload an encrypted export before attempting deployment.
- Production deployment remains manual and protected by the `production` GitHub Environment.
- Cloudflare D1 Time Travel remains the primary point-in-time recovery mechanism; it is not a substitute for an independent encrypted export and restore rehearsal.
