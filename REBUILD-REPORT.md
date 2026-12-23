# Manara reconstruction report
Date: 2026-12-23
Pinned AMAL commit: `0dc16eacacf3854f5e76237546b9fa745376a027`

## Source archive
- Pinned recursive Git tree: 355 entries, 270 blobs, 85 tree entries; response not truncated.
- All 270 source paths are present in Manara.
- 269 files are byte-identical to their pinned source Git blobs.
- One load-test script is sanitized: its hard-coded test password was removed; it now requires `TEST_PASSWORD`, explicit `BASE_URL`, and explicit local or remote isolated-target opt-in. Original and replacement Git blob hashes are recorded in `archive/metadata/EXCLUSIONS.json`.
- No source paths are excluded.
- Original source bytes: 993,882; archive bytes after sanitization: 994,140.
- Full source tree index: `archive/metadata/SOURCE-TREE.json`.
- Per-file SHA-256 manifest is generated and uploaded by CI as artifact `amal-source-sha256-manifest`.

## Clean-room reconstruction and verification
<badge>PASS</badge> GitHub Actions run `51363320160` on Manara commit `9eb2b6e070e6448203d5f000091c162780173688`.

The runner checked out Manara only, restored AMAL from its local archive, and did not clone or contact the original AMAL repository.

Verified commands:
- `node scripts/verify-manara.mjs`: PASS.
- `node scripts/verify-archive.mjs --write`: PASS; 270 files verified, one sanitized replacement, zero excluded paths.
- `bash -n scripts/rebuild-amal.sh`: PASS.
- `pnpm install --frozen-lockfile`: PASS; all 14 workspace projects, 451 packages.
- `pnpm typecheck`: PASS.
- `pnpm lint`: PASS.
- `pnpm validate:arch`: PASS.
- `pnpm test`: PASS; 115 tests across 20 test files (Admin 14, Artisan 14, Customer 22, Backend 65).
- `pnpm build`: PASS; Core, Customer, Artisan, Reels, Advertising, Admin, and Backend all built. Backend Wrangler commands ran with `--dry-run` for default, staging, and production configurations only.

No production deployment, live database migration, paid provisioning, DNS change, or production data operation was performed.

## Remaining boundaries
- Package installation requires package-registry access or a populated local package cache. The source restoration itself is independent of the original AMAL repository.
- External service accounts, credentials, live data, DNS, Cloudflare resources, and production infrastructure are not included.
- Passing local builds/tests does not prove hosted production readiness.
