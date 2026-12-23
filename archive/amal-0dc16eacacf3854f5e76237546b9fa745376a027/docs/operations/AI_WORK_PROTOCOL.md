# AMAL AI Work Protocol

**Status:** Normative operating procedure. This file governs AI-assisted work on AMAL.
**Canonical companion:** [PROJECT_STATE.md](./PROJECT_STATE.md). Read it before every task.

## 1. Source-of-truth hierarchy

When information conflicts, use this order and record the conflict:
1. Current repository state at the exact checked-out commit (code, migrations, workflows, tests).
2. Current environment/provider evidence returned during this task (never infer live state from old notes).
3. Approved product and architecture decisions in `/CONSTITUTION.md` and accepted ADRs.
4. `PROJECT_STATE.md` and the latest dated `SESSION_HANDOFF.md` (navigation and continuity, not proof of runtime state).
5. Conversation history and model memory (helpful clues only; never authoritative for implementation status).

A newer conversation statement does not silently override a recorded product decision. Ask only if the change is ambiguous or materially risky.

## 2. Mandatory task-start protocol

Before changing anything:
- Read `CONSTITUTION.md`, `PROJECT_STATE.md`, this protocol, the latest handoff, and relevant ADRs.
- Verify repository, branch, HEAD SHA, working tree/PR state, and changed files.
- Inspect the actual target code and tests; do not rely on excerpts or a previous assistant summary.
- Identify the requested outcome, affected modules/files/tables/routes/workflows, dependencies, risks, and rollback.
- Classify each statement as **verified**, **planned**, **unknown**, or **blocked**.
- If a required source cannot be read or a tool fails, stop that dependent action and report the exact limitation. Never fill gaps with guesses.

## 3. Evidence labels (mandatory)

Every progress report and handoff must distinguish:
- **VERIFIED:** directly observed in current source, command/test output, deployment metadata, or provider response. Include path, SHA/run/version, and timestamp where available.
- **IMPLEMENTED, NOT VERIFIED:** code or docs committed, but relevant checks have not passed.
- **PLANNED:** design only; no implementation claim.
- **UNKNOWN:** evidence unavailable or stale.
- **BLOCKED:** action cannot proceed; state why and the safe next condition.

Never say "done", "fixed", "deployed", "secure", "100%" or "passed" without the evidence that supports that exact claim. A successful build is not proof of runtime behavior; a read-only load test is not proof of transactional capacity.

## 4. Scope and anti-drift rules

- Work on one explicit workstream at a time. Finish its inspect → change → test → review → handoff cycle before switching.
- Maintain a task checklist with acceptance criteria. Do not silently expand scope.
- Do not redo completed work unless a regression, conflict, or missing evidence is found.
- Before each edit, inspect the current file and its latest blob SHA. Never overwrite concurrent changes.
- Keep commits small and focused. Do not force-push or rewrite shared history.
- Do not create duplicate sources of truth. Update the canonical state and handoff when facts change.
- If a new request conflicts with an approved decision, record the conflict and ask one concise clarification only when the user's intent is genuinely ambiguous.

## 5. Safety boundaries

- Never target production D1 for tests, restore drills, migrations rehearsal, or synthetic writes.
- Verify environment name, D1 UUID, Worker name, and commit SHA before any write/deploy.
- Never touch the unrelated Worker named `amel`.
- Never print, request, commit, or expose secrets, OTP values, tokens, or personal data.
- No production deployment, destructive migration, paid-resource provisioning, secret rotation, or irreversible action without the required explicit authorization and release gates.
- Prefer additive, backward-compatible changes. Use expand → migrate/backfill → verify → contract.
- Preserve old frontends and rollback targets until parity and cutover evidence exists.
- If environment identity, backup integrity, authorization, or data ownership is uncertain, fail closed.

## 6. Task completion protocol

For each workstream:
1. Record baseline commit and observed state.
2. Write acceptance tests before or with the change.
3. Make the smallest coherent change.
4. Run relevant tests; record exact commands, run IDs, results, and failures.
5. Review diff for unintended changes and secret leakage.
6. Update `PROJECT_STATE.md`, decision log if needed, and `SESSION_HANDOFF.md`.
7. State what changed, what was tested, what remains, and whether production was touched (normally: no).

## 7. Session handoff protocol

At the end of every meaningful work session, replace the "Current handoff" section in `SESSION_HANDOFF.md` with:
- Date/time (UTC) and exact repo/branch/HEAD SHA.
- Goal and completed work with commit/file references.
- Tests run and exact results; tests not run and why.
- Open blockers and risks.
- The single next action, its prerequisites, and explicit non-goals.
- Any changed decisions with links to their approval/evidence.

The next session starts by reading this file and verifying its HEAD SHA against GitHub. If it does not match, refresh state from the repository before acting.

## 8. Hallucination and ambiguity brake

If two sources disagree, report both references and prefer the higher-ranked source above. If a claim cannot be checked, mark it UNKNOWN. Never invent filenames, branches, commit IDs, test results, deployed versions, API behavior, or provider availability. Never claim that a tool action succeeded until its returned result confirms success.

## 9. Definition of done

A workstream is complete only when its stated acceptance criteria pass, the diff is reviewed, evidence is recorded, and the handoff is updated. A documentation plan is not an implementation. A merged PR is not a production deployment. A deployment is not a verified user journey until post-deploy checks pass.
