# Manara reconstruction report
Date: 2026-12-23
Pinned AMAL commit: `0dc16eacacf3854f5e76237546b9fa745376a027`

## Source archive result
- Pinned recursive Git tree: 355 entries, 270 blobs, 85 tree entries; response not truncated.
- Original source tracked blob bytes: 993,882.
- Archived source paths: 270 of 270.
- Archived bytes after safe sanitization: 994,140.
- 269 files are byte-identical to their pinned source Git blobs.
- One load-test script is sanitized: its hard-coded test password was removed; it now requires `TEST_PASSWORD`, explicit `BASE_URL`, and explicit local or remote isolated-target opt-in. Original and replacement Git blob hashes are recorded in `archive/metadata/EXCLUSIONS.json`.
- No source paths are excluded.
- Full source tree index preserved in `archive/metadata/SOURCE-TREE.json`.
- `scripts/verify-archive.mjs` verifies all source paths, exact source blob identities or the documented sanitized replacement, file sizes, and computes SHA-256 for every file.

## Reconstruction method
The rebuild script restores from `archive/amal-0dc16eacacf3854f5e76237546b9fa745376a027/`. It does not clone or contact the original AMAL repository. Package installation still requires Node 22, Corepack/pnpm 9.15.0, and access to the package registry or a local cache.

## Verification evidence
- GitHub Actions run `51362427756` on commit `b4c87d3fb0f4e95db2e25fd308d946b153856e18`: SUCCESS for the 269-file archive before the final sanitized test-script addition.
- Clean-room restore from the Manara checkout: SUCCESS; the job had no AMAL checkout and restored the Constitution, backend entry point, and pnpm lockfile from the local archive.
- SHA-256 manifest generated and uploaded as workflow artifact `amal-source-sha256-manifest` (90-day retention).
- Final 270-file archive including the sanitized test script: pending CI verification.
- Full dependency installation, typecheck, lint, tests, and production build: NOT YET RUN.
- Production readiness: NOT CLAIMED.
- External service accounts, secrets, live data, DNS, Cloudflare resources, and production infrastructure: NOT INCLUDED.

## Remaining gates
1. Verify the final 270-file archive in CI.
2. Run the full dependency install, typecheck, lint, architecture validation, tests, and builds from the local payload.
3. Review the generated SHA-256 manifest and sanitized test script.
4. Document external service prerequisites separately before operational restoration.
