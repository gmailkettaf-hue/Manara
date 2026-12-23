# Manara reconstruction report
Date: 2026-12-23
Pinned AMAL commit: `0dc16eacacf3854f5e76237546b9fa745376a027`

## Current result
- Source repository identity checked against the pinned commit: VERIFIED.
- Recursive source tree retrieved: 355 entries, including 270 blobs and 85 tree entries; API response was not truncated.
- GitHub-reported tracked blob size total: 993,882 bytes.
- Preserved authoritative document subset: present in Manara.
- Full AMAL source archive in Manara: NOT DONE.
- Per-file SHA-256 archive manifest: NOT DONE.
- Offline reconstruction from Manara alone: NOT POSSIBLE YET.
- Clean-room rebuild from Manara alone: NOT RUN.
- CI workflow result: NOT VERIFIED.

## Important distinction
The current bootstrap script checks out the original AMAL repository. It is a pinned online bootstrap, not an independent reconstruction from a local Manara payload.

## Next gates
1. Complete security and file-type audit of the pinned tree.
2. Archive all eligible text and binary source assets into a versioned payload directory.
3. Verify every archived file against the source Git blob and record SHA-256, size, and mode.
4. Document exclusions and prove the archive inventory reconciles with the Git tree.
5. Replace the network-clone bootstrap with local-payload reconstruction.
6. Run a clean-room build from a fresh Manara checkout with AMAL repository access unavailable.
7. Run acceptance tests and record evidence.
