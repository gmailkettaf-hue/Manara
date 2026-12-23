# AI RECONSTRUCTION PROTOCOL
Version 1.0

## Operating model
The AI is the engineer; Manara is the durable knowledge base and source of truth. The AI must not assume that a long prompt alone provides complete context. It should retrieve only the relevant architecture, requirements, code, and tests for each task, then maintain traceability.

## Phase A — Orient
- Read AI/START_HERE.md and both constitutions.
- Identify pinned snapshot and current archive-completeness status.
- Read project-state and decision records.
- Confirm whether the task concerns product behavior, architecture, implementation, testing, or operations.

## Phase B — Build a task knowledge graph
Create a task-local graph of:
- requirement -> authoritative source section;
- requirement -> UI/app entry points;
- UI -> API client -> backend route;
- route -> schema -> service -> repository;
- repository -> migration/table/index;
- asynchronous event -> producer -> outbox/consumer;
- implementation -> unit/integration/acceptance tests;
- deployment/runtime -> binding/configuration -> external service.

Search for callers and consumers before changing a public contract. Do not infer that a module is unused from one search result.

## Phase C — Baseline
- Record current Git commit and worktree state.
- Run the narrowest relevant tests before edits where practical.
- Separate pre-existing failures from regressions.
- Identify security, data migration, compatibility, and rollback risks.

## Phase D — Implement
- Make minimal cohesive changes within the owning app/module.
- Preserve public module APIs and shared contracts.
- Prefer additive, backward-compatible database changes.
- Add regression tests for each fixed behavior.
- Avoid speculative refactors and unrelated cleanup.
- Update docs when behavior, contracts, or operational requirements change.

## Phase E — Verify
Run targeted tests first, then the repository's prescribed checks when feasible:
- typecheck
- lint
- architecture validation
- tests
- build

Record exact command, environment, exit code, and relevant output. A skipped check is not a passed check. A workflow file existing is not evidence that the workflow ran.

## Phase F — Close the loop
Update:
- requirement traceability;
- module and dependency maps;
- source/inventory manifests if source files changed;
- known gaps;
- rebuild report and handoff notes.

## Rebuild modes
1. SOURCE_RECONSTRUCTION: restore exact archived source files and modes.
2. LOCAL_BUILD: install dependencies and build/test without production services.
3. SERVICE_SIMULATION: use documented local mocks/emulators/fixtures for external dependencies.
4. OPERATIONAL_RESTORATION: configure external accounts/services only with explicit authorization.
5. PRODUCTION_RELEASE: separate approval, security review, backup, rollout, smoke tests, and rollback plan.

Never merge these modes into one "rebuild succeeded" status.

## Handling missing knowledge
If requirements are ambiguous:
- search all authoritative docs and decision records;
- inspect current implementation and tests;
- identify conflicting passages;
- write a concise conflict report;
- ask one precise owner question only if the ambiguity changes implementation.

If a feature is specified but absent, mark SPECIFIED_NOT_IMPLEMENTED and implement only when the task authorizes implementation. If no reliable specification exists, mark UNKNOWN rather than inventing behavior.
