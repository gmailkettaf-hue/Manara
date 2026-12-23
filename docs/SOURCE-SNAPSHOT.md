# Authoritative AMAL source documents mirrored in Manara

Manara includes verbatim copies of selected governing documents from the AMAL source snapshot pinned in `amal-rebuild.json`. These copies let a reader understand the approved product and engineering rules without first opening the AMAL repository.

## Provenance

- Repository: https://github.com/gmailkettaf-hue/Amel
- Branch inspected: `main`
- Exact source commit: `0dc16eacacf3854f5e76237546b9fa745376a027`
- Snapshot date: 2026-12-23
- Constitution: v6.15

The `source/` directory is a read-only reference snapshot. It is not a fork and must not silently drift from the pinned AMAL commit.

## Mirrored documents

- `source/CONSTITUTION.md`
- `source/docs/operations/START_HERE.md`
- `source/docs/operations/PROJECT_STATE.md`
- `source/docs/operations/AI_WORK_PROTOCOL.md`
- `source/docs/operations/DECISION_LOG.md`
- `source/docs/operations/SESSION_HANDOFF.md`
- `source/docs/development.md`
- `source/docs/frontend-development.md`
- `source/docs/decisions/ADR-001-password-hashing.md`
- `source/docs/decisions/ADR-002-otp-provider.md`
- `source/docs/decisions/ADR-003-outbox-consumer.md`
- `source/docs/decisions/ADR-004-artisan-geo.md`
- `source/docs/decisions/ADR-005-media-strategy.md`
- `source/docs/decisions/ADR-006-d1-backup.md`
- `source/docs/decisions/ADR-007-independent-frontend-applications.md`
- `source/docs/decisions/ADR-009-pwa-silent-updates.md`
- `source/docs/operations/deployment-and-recovery-runbook.md`
- `source/docs/runbooks/d1-backup-and-restore.md`

## Authority and update rule

The pinned AMAL commit is the canonical source for code and specifications. Mirrored documents are convenience copies for offline reading. If a mirror and pinned source differ, the pinned source wins and the mirror must be refreshed with its provenance updated.

When advancing the pin, review every mirrored file, add newly accepted ADRs and essential runbooks, remove superseded documents only with an explicit note, and rerun `node scripts/verify-manara.mjs`.
