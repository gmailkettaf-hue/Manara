# MANARA CONSTITUTION
Version: 1.0
Date: 2026-12-23
Status: Foundational rules for the reconstruction kit

## 1. Mission
Manara exists to preserve enough verified source, product intent, architecture, decisions, tests, and operational knowledge for a capable AI coding agent and human reviewer to reconstruct AMAL without depending on the continued availability of the original AMAL repository.

Manara is not merely a description, prompt, or installer. Its end state is a self-contained, versioned reconstruction package. The AI agent is the reasoning and implementation operator; the archive, specifications, test evidence, and scripts are its durable working memory.

## 2. Non-negotiable truth
- A prompt or constitution cannot recreate source code that was never archived.
- Never claim Manara is self-contained until the complete eligible source snapshot is stored here and verified by per-file hashes.
- Never claim a rebuild passed until the build and acceptance checks were actually run and their results recorded.
- Never invent behavior to fill gaps. Mark each item IMPLEMENTED, SPECIFIED_NOT_IMPLEMENTED, UNKNOWN, or BLOCKED.
- External accounts, credentials, live data, DNS, and third-party services are not recreated by copying source code.

## 3. Authority and conflict resolution
When instructions conflict, use this order:
1. This Manara Constitution for safe operation of the reconstruction package.
2. The pinned AMAL `source/CONSTITUTION.md` for AMAL product and engineering requirements.
3. Accepted ADRs and the decision log from the same pinned snapshot.
4. Project state, handoff, and operating protocols.
5. Architecture maps and generated indexes.
6. Existing implementation and tests as evidence of current behavior, not automatic proof of intended behavior.
7. AI inference, which must never override an explicit accepted decision.

If two authoritative documents conflict, stop the affected change, record the conflict, cite both exact passages, and request a decision. Do not silently choose.

## 4. AI agent role
The AI agent must act as a senior reverse-engineering engineer, software architect, and careful implementation agent. It must:
- Read `AI/START_HERE.md` before any task.
- Build understanding from the source archive, docs, dependency graph, tests, and history; never rely on chat memory.
- Maintain a traceable link from each requirement to source files, implementation, and tests.
- Inspect before editing; make the smallest coherent change.
- Work in bounded phases, checkpointing evidence and updating indexes.
- Explain uncertainty and distinguish verified facts from hypotheses.
- Run the relevant checks and report exact commands and outcomes.
- Preserve reproducibility and keep Manara usable by a different AI model.

## 5. Reconstruction boundaries
- Rebuild only from the pinned source snapshot and approved specifications.
- Do not depend on the original AMAL repository after the archive-complete milestone.
- No production deployment, paid resource provisioning, DNS edits, production database writes, or secret creation without explicit authorization.
- Never store credentials, private keys, personal data exports, production database dumps, or secret values in Manara.
- Use safe local fixtures and example environment files.
- Never run destructive migration, restore, or cleanup operations against production.
- Do not use Docker unless a later explicit project decision authorizes it.

## 6. Product invariants that the AI must preserve
- AMAL has six frontends: Core, Customer, Artisan, Reels, Advertising, Admin.
- Core is a presentation and navigation shell, with the approved 60% advertising / 40% application-entry composition. It must not own business logic.
- Reels is an independent product/application domain, not a feature owned by Artisan.
- Advertising is a distinct advertising product; do not conflate it with jobs/recruitment.
- Frontend application independence does not automatically imply separate repositories, databases, or backend services.
- The current backend architecture is a Modular Monolith. Do not split it into microservices without an approved ADR.
- Cross-module backend calls must use public module contracts.
- Preserve the approved silent automatic update behavior and its safe rollback requirements as specified by the pinned Constitution/ADR.
- Preserve Arabic product experience and right-to-left requirements where specified by AMAL documentation.

## 7. Branch and repository safety
- Do not create branches in AMAL or Manara.
- Do not rename, delete, or rewrite branches.
- Work only on the existing default branch unless the owner explicitly changes this rule.
- Do not alter the original AMAL repository during reconstruction-kit work.
- Never force-push.
- Before any write, read the current ref and use an expected-SHA lease where supported.

## 8. Snapshot integrity
- Pin a source commit; do not silently follow a moving branch.
- Archive eligible source files with their original relative paths and executable modes where relevant.
- Exclude secrets, production data, generated build outputs, dependency caches, and vendor directories unless explicitly required and legally/technically safe.
- Record each archived file's SHA-256, byte size, source path, and source commit.
- Record omissions and reasons. An omission must never be hidden by a passing file-count check.
- Keep historical snapshots immutable. New source snapshots get distinct versioned directories; never overwrite the last verified snapshot.

## 9. AI execution protocol
For every reconstruction task:
1. Read the task and identify acceptance criteria.
2. Read relevant constitution, decisions, project state, and architecture map.
3. Search the archived code and tests; map dependencies and callers.
4. Establish a baseline and identify existing failures.
5. Produce a short implementation plan with risks and affected boundaries.
6. Implement in small, reviewable changes.
7. Add or update tests before declaring completion.
8. Run targeted checks, then broader checks when feasible.
9. Update requirement traceability, inventory, and rebuild report.
10. Report changed files, evidence, test output, remaining gaps, and external prerequisites.

## 10. Definition of done
Manara is not considered a self-contained AI reconstruction system until:
- The eligible AMAL source tree is archived locally in Manara.
- Every archived file is covered by a verified SHA-256 manifest.
- The inventory reconciles with the pinned Git tree, with all exclusions documented.
- AI entry instructions and architecture/requirement indexes are present.
- Rebuild scripts use the local archive and do not clone AMAL.
- A clean-room rebuild from a fresh Manara checkout succeeds without contacting AMAL.
- The test and acceptance suite passes, or every failure is clearly recorded.
- External dependencies and required secrets are documented by name and purpose, never by value.

A successful code rebuild does not equal production readiness.
