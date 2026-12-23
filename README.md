# Manara — AMAL Reconstruction Kit

**Purpose:** preserve the exact source reference, architecture, operating rules, and repeatable build procedure needed for an independent developer to reconstruct and verify AMAL.

Manara is an AI-first reconstruction kit with a pinned local AMAL source archive and an AI-readable engineering knowledge base. It is not a replacement for AMAL's source repository and does not pretend that external infrastructure, production data, credentials, or paid services can be recreated from source code alone.

## Quick start

Verify the Manara package itself before using it:

```bash
node scripts/verify-manara.mjs
bash -n scripts/rebuild-amal.sh
```

Requirements: Git, Bash (Linux/macOS/WSL), Node.js 22, and Corepack.

```bash
git clone https://github.com/gmailkettaf-hue/Manara.git
cd Manara
chmod +x scripts/rebuild-amal.sh
./scripts/rebuild-amal.sh
```

By default, the script checks out the exact AMAL commit pinned in `amal-rebuild.json` into `./amal-source`, installs the frozen dependencies, and runs the documented local verification suite. It never deploys, provisions paid resources, writes to production, or requests secrets.

## AI-first reconstruction

Manara is designed to be operated by an AI coding agent. Before doing any work, the agent must read:

1. `MANARA_CONSTITUTION.md`
2. `AI/START_HERE.md`
3. `AI/PROJECT-MAP.md`
4. `AI/RECONSTRUCTION-PROTOCOL.md`

The AI must trace each requirement to authoritative documents, implementation files, and tests. It must label claims VERIFIED / SPECIFIED / INFERRED / UNKNOWN / BLOCKED, and it must never invent missing product behavior.

**Current status:** the AI constitution, project map, protocol, preliminary source inventory, and external-dependency register have been added. The pinned source payload is stored locally (270/270 source paths; one load-test script is sanitized to remove its hard-coded test credential). Run `node scripts/verify-archive.mjs --write` to verify included files and generate the SHA-256 manifest. Package installation still requires a registry or local cache. The clean-room restore, typecheck, lint, architecture validation, 115 tests, and all application/backend dry-run builds have passed in GitHub Actions.

## What is preserved here

- `amal-rebuild.json`: immutable source repository + commit pin and verified project inventory.
- `scripts/rebuild-amal.sh`: deterministic source checkout, dependency installation, and local verification.
- `docs/RECONSTRUCTION.md`: end-to-end reproduction procedure and environment boundaries.
- `docs/ARCHITECTURE.md`: product and technical architecture map.
- `docs/KNOWN-GAPS.md`: explicit incomplete areas; no planned feature is represented as implemented.
- `source/`: verbatim copies of the Constitution, state ledger, AI protocol, decision log, ADRs, and operating runbooks from the pinned snapshot.
- `docs/REBUILD-CHECKLIST.md`: acceptance criteria separating source reconstruction, operational readiness, and production release.
- `scripts/verify-manara.mjs`: verifies the manifest, pinned source identity, required reference documents, and local-only safety flags.
- `MANARA_CONSTITUTION.md` and `AI/`: AI operating constitution, project map, and reconstruction protocol.
- `SOURCE-INVENTORY.json`: preliminary pinned-tree inventory; not yet an archive hash manifest.
- `KNOWN-EXTERNAL-DEPENDENCIES.md`: services and credentials that source code cannot reproduce.
- `REBUILD-REPORT.md`: evidence-based status and remaining gates.

## Source of truth

- AMAL source: https://github.com/gmailkettaf-hue/Amel
- Pinned source commit: `0dc16eacacf3854f5e76237546b9fa745376a027`
- Constitution at that commit: `CONSTITUTION.md` (version 6.15, dated 2026-12-23).

The pin is deliberate: a future change to AMAL's default branch must not silently change what an older Manara reconstruction produces. Update the pin only after reviewing the new AMAL snapshot and updating this inventory.

## Important limitation

A source rebuild can reproduce the repository's code and run the checks configured in that snapshot. It cannot, by itself, reproduce Cloudflare accounts, D1 production data, DNS, Pages projects, Worker secrets, SMS delivery, media vendors, or production access policies. Those require separately authorized provisioning and credentials. Never commit secrets or production exports to Manara.

## Language

The source project uses Arabic for product-facing content and English for most technical identifiers and code. Manara documentation is English-first so an independent engineering team can follow it; the AMAL Constitution remains the authoritative product/architecture specification.
