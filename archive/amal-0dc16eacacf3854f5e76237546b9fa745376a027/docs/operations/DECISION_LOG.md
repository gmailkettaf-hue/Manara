# AMAL — Decision Log

This is the durable record of approved decisions and material changes. It complements (does not replace) `CONSTITUTION.md` and accepted ADRs.

## Approved product decisions

| ID | Decision | Authority / evidence | Status |
|---|---|---|---|
| D-001 | Customer experience is Instagram-inspired; artisan experience is Facebook-inspired. Amal keeps its own brand/assets. | `CONSTITUTION.md` v6.4; PR #12 | Approved |
| D-002 | Customer + artisan experiences belong to one role-adaptive user application/account; admin remains a separate protected app. | `CONSTITUTION.md` v6.4; PR #12 | Approved product direction; implementation unverified |
| D-003 | Reels, commercial advertising and recruitment are core final-product scope. Commercial ads and job listings remain separate domains. | `CONSTITUTION.md` v6.4; safe repair blueprint | Approved scope; implementation unverified |
| D-004 | Do not use production D1 for tests or restore rehearsals; use local/disposable/isolated targets. | Safe repair blueprint | Safety invariant |
| D-005 | Do not touch unrelated Worker `amel`; application Worker names are `amal-backend` and `amal-backend-staging`. | Safe repair blueprint and environment inventory | Safety invariant; verify names before deployment |
| D-006 | Keep OTP registration fail-closed in production until a real Algeria-capable provider, rate controls and delivery evidence are implemented. | ADR-002 and safe repair blueprint | Release gate |
| D-007 | Preserve the Cron-inline outbox model unless measured evidence and a superseding ADR justify a change. | ADR-003 and safe repair blueprint | Current architecture decision |
| D-008 | Do not implement media uploads/R2 ad hoc; first approve a media architecture ADR covering upload, scanning, transcoding, moderation, delivery, deletion and retention. | ADR-005 and safe repair blueprint | Required prerequisite |

## Change-control rules

- New decisions must include an ID, date, exact decision, reason, alternatives considered, affected files/modules/data, migration/compatibility impact, rollback, and explicit approval source.
- A conversation suggestion is not an approved decision until the user explicitly accepts it or it is already present in the constitution/accepted ADR.
- If a new request conflicts with an approved decision, do not silently rewrite the decision. Record the conflict and ask one focused question only if intent cannot be resolved from the user's explicit instruction.
- Superseded decisions remain in this file with a superseded status and a link to the replacement; never erase decision history.


## Reels and independent-application decisions — 2026-12-22

| ID | Decision | Authority / evidence | Status |
|---|---|---|---|
| D-009 | AMAL CORE is a lightweight central connector/coordinator; Customer, Artisan, Reels, Advertising, and Admin own independent application/business domains. Independence begins with code/domain boundaries and contracts; it does not force separate databases, Workers, or microservices immediately. | User approval in the 2026-12-22 Reels architecture discussion; Constitution v6.6 | Approved direction |
| D-010 | Display is a presentation-only client receiving display content from CORE; it does not own business logic or access application databases. | User clarification in the 2026-12-22 Reels architecture discussion; Constitution v6.6 | Approved direction |
| D-011 | MCP was previously selected for bounded cross-application capability access. | Superseded by D-015; retained as historical decision | Superseded |
| D-012 | Reels is an independent product/application domain. A non-subscribed artisan's current free publishing policy is one active free Reel at a time; distribution expiry does not delete the Reel from its owner's library. Policy details remain changeable within Reels. | User approval in the 2026-12-22 Reels discussion; Constitution v6.6 | Approved direction |


## Implementation progress — 2026-12-22

- **R-001 (implementation record):** Added Reels-owned D1 metadata table in migration 0015 and registered table ownership. D1 does not store video bytes.
- **R-002 (implementation record):** Added repository/service primitives for draft records, owner-library reads, guarded publication transitions, and distribution updates.
- **R-003 (safety):** The free active-Reel limit is checked by a conditional INSERT using the Reels-owned configured limit; avoid a fixed unique index that would prevent changing the policy later.
- **Validation status:** source writes confirmed through GitHub; runtime tests, typecheck, lint, build, and migration execution are not yet verified. No production or paid resources changed.


## AMAL BRAIN decision — 2026-12-22

| ID | Decision | Authority / evidence | Status |
|---|---|---|---|
| D-013 | AMAL BRAIN was previously proposed as an MCP coordination layer. | Superseded by D-015; retained as historical decision | Superseded |

Historical implementation note (superseded by D-015): the former Brain prototype forwarded caller bearer tokens to configured HTTPS MCP endpoints; no endpoint was configured or activated.


## Historical — AMAL BRAIN without AI (Constitution 6.9; superseded by D-015)

- User decision: AMAL does not need AI models or AI agents in the current platform architecture; adding them would create unnecessary complexity.
- Historical design: BRAIN was deterministic application code with bounded MCP tool discovery/invocation and authorization enforced by the owning application. This design is not part of AMAL v1 after D-015.
- No LLM/model provider, model API key, AI agent framework, or paid AI service is to be integrated into AMAL v1.
- MCP was considered independently of AI, but was removed from AMAL v1 by D-015 because it was unnecessary for the current Modular Monolith.
- This decision is recorded in Constitution 6.9. Reconsider only if the user explicitly changes product direction.


## 2026-12-22 — AMAL CORE single scrollable home (Constitution 6.10)

- User approved one expandable Core home page instead of introducing a second home page.
- Preserve the approved 60/40 composition at the top: advertising display area and independent application entry points.
- Add further approved presentation sections vertically below the initial composition as product needs evolve.
- Load sections, components, and media progressively/on demand to protect initial load and runtime performance.
- Core remains presentation and navigation only; business rules, operations, and data remain owned by Customer, Artisan, Reels, Advertising, and Admin.
- Constitution advanced from 6.9 to 6.10. This is a product/layout decision, not a claim that all future sections are implemented.

## 2026-12-22 — Independent frontend applications (Constitution 6.11)

| ID | Decision | Authority / evidence | Status |
|---|---|---|---|
| D-014 | Customer, Artisan, Reels, Advertising, and Admin each own an independently buildable, testable, deployable, disableable, and removable frontend project inside the existing Monorepo. CORE navigates by full-page navigation in the same tab; it does not compose sibling app runtimes. Removing a frontend does not delete its backend domain or data. | User requested deeper research and approved the recommendation; Constitution 6.11; ADR-007 | Approved |

- Keep Git Monorepo; separate app packages and pipelines, not separate repositories by default.
- No iframe, Module Federation, shared frontend runtime, or cross-app source imports in v1.
- Shared design/tooling packages may be used at build time only when narrow and versioned; no shared business state.
- Full navigation unloads the previous document and permits its JS heap to be reclaimed; it does not guarantee immediate release of browser caches or service-worker resources.
- Implementation inventory at decision time: `apps/customer`, `apps/artisan`, `apps/reels`, and `apps/admin` have frontend packages; CORE is maintained on its own PR branch; no `apps/advertising` frontend package was found on the Brain branch. This is a target architecture decision, not a claim that all five interfaces already exist.


## 2026-12-22 — Remove AMAL BRAIN and MCP (Constitution 6.12)

| ID | Decision | Authority / evidence | Status |
|---|---|---|---|
| D-015 | AMAL v1 has no AMAL BRAIN layer and no MCP transport/endpoints. Inside the current Modular Monolith, modules communicate through their existing public TypeScript APIs and direct in-process calls. Existing Events/Outbox are used only for genuinely asynchronous workflows. Do not add a central coordinator, duplicate REST layer, or event bus solely to connect modules. Reconsider a remote protocol or infrastructure boundary only when independently deployed services or a measured operational requirement make it necessary. | User explicitly approved removal of unnecessary Brain/MCP complexity on 2026-12-22; Constitution 6.12 | Approved |

**Scope clarification:** D-015 governs the AMAL product runtime only. It does not prohibit external MCP developer/operations tools (for example, GitHub MCP or Cloudflare MCP) used to inspect or administer repositories and infrastructure. Such tooling is not an AMAL application service, is not deployed as part of the product, and must remain subject to the repository's authorization and production-safety rules.

- Implementation removes the Brain module, its authenticated routes/client/tests, the Reels MCP endpoint/tests, and the unused REELS_MCP_URL binding.
- Reels business services, HTTP API, data ownership, migrations, and frontend remain intact.
- No database migrations were reverted or applied; no deployment, secret, paid service, or Cloudflare resource was changed.
- Existing D-011 and D-013 are superseded, not erased, to preserve decision history.


## Reconciliation — authoritative product and implementation inventory (2026-12-23)

This entry resolves stale historical descriptions without deleting their history. The current authority is Constitution v6.15 plus live source; the old entries below remain historical where marked.

- **Customer / Artisan:** any older note describing one role-adaptive frontend is superseded. The approved current product has separate Customer and Artisan frontend packages/experiences with shared account/auth contracts.
- **CORE:** older wording such as "coordinator" must not imply business orchestration or a backend control plane. CORE is presentation, advertising display and navigation only; direct app access remains possible.
- **Display:** presentation-only Display is a future concept, not a seventh implemented frontend. There is no `apps/display` package in the reconciled tree.
- **Frontend inventory:** six packages exist: Core, Customer, Artisan, Reels, Advertising and Admin. Customer/Artisan and Advertising/Admin share workflow YAML files, but each app has an independent job with its own build, production environment gate, deploy and verification. This satisfies ADR-007's independent pipeline lifecycle; a separate YAML file per app is not required.
- **Backend inventory:** 13 implemented modules exist. Jobs & Recruitment is the fourteenth target domain but is not implemented; do not represent it as an active API/module.
- **PWA:** ADR-009 is accepted product intent, not completion evidence. Only Core has manifest/SW files. Core's current fixed cache and unconditional `skipWaiting` do not satisfy the full safe versioned-update/rollback contract. All-app PWA parity remains open.
- **D1 topology:** the "one Worker + one D1" shorthand means one Worker codebase/service and one `DB` binding per environment. Dev, staging, production and loadtest use separate D1 databases; they must never share test data with production.
- **CORS:** the Advertising Pages origin was missing from staging/production/loadtest config and has now been added in source. Runtime behavior remains unverified until authorized deployment and preflight checks.
- **Core deploy trigger:** shared package changes now trigger Core's Pages workflow because Core consumes shared workspace code.
- **Status ledger:** `PROJECT_STATE.md` was replaced with a current inventory and explicit VERIFIED / PLANNED / NOT VERIFIED labels. Older snapshots in Git history are historical, not current operational truth.
