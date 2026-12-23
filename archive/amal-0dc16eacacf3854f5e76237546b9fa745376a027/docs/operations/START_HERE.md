# AMAL — Session Start Checklist

Use this page as the first action in every new conversation or resumed work session.

## Mandatory start sequence

1. Open the repository `gmailkettaf-hue/Amel`; read `CONSTITUTION.md`.
2. Read `docs/operations/PROJECT_STATE.md`, `AI_WORK_PROTOCOL.md`, `DECISION_LOG.md`, and `SESSION_HANDOFF.md`.
3. Verify the current branch, HEAD SHA, PR status, changed files, and latest CI result directly from GitHub. Do not assume the handoff SHA is still current.
4. Compare the live repository with the handoff. If any mismatch exists, refresh the state ledger before changing files.
5. Inspect the exact code, migration, workflow, and tests affected by the task. The documents are navigation, not substitutes for source inspection.
6. State the single active workstream, acceptance criteria, safety boundaries, and rollback before editing.
7. Mark each claim VERIFIED / IMPLEMENTED-NOT-VERIFIED / PLANNED / UNKNOWN / BLOCKED.

## Hard stop conditions

- Repository, branch, environment, D1 UUID, Worker name, or commit identity is ambiguous.
- Required context documents cannot be read or conflict without resolution.
- Production, paid resources, destructive migration, secret rotation, or irreversible action lacks explicit authorization.
- A required backup/restore, authorization, compatibility, or CI gate fails.

## End-of-session

Update `SESSION_HANDOFF.md` and `PROJECT_STATE.md` with exact evidence, current HEAD, tests and results, blockers, and one next action. Never claim a pending check passed.
