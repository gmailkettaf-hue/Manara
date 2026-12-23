# AMAL architecture map (pinned snapshot)

This document summarizes the architecture represented by the AMAL source commit in `amal-rebuild.json`. The pinned `CONSTITUTION.md` and accepted ADRs are authoritative if this summary ever differs.

## Product shape

AMAL is a marketplace for services and artisans, initially targeting Sétif, Algeria. It is a pnpm monorepo with six independently buildable frontend applications and one backend application.

### Frontend applications

| App | Responsibility | Boundary |
|---|---|---|
| Core | Entry point, advertising presentation, app discovery and navigation | Presentation/navigation only; no application business logic |
| Customer | Customer discovery and service-request experience | Owns customer-facing UI and journeys |
| Artisan | Professional artisan workspace | Owns artisan-facing UI and journeys |
| Reels | Short-form video discovery and interaction | Independent product/app domain |
| Advertising | Commercial advertising workflows | Separate from recruitment/jobs |
| Admin | Protected administration and moderation | Separate privileged frontend |

Core initially presents a 60/40 composition: advertising display and application entry points. It navigates to each app using full-page navigation in the same tab. It does not embed sibling apps with iframes or runtime federation. Each app can be developed and built independently; independence does not require a separate Git repository, Worker, or database.

### Backend

The backend is a Cloudflare Worker using Hono and Zod, organized as a Modular Monolith with DDD-style module boundaries and vertical slices. Modules expose public APIs through their `index.ts`; cross-module code should use those public APIs rather than importing private implementation files.

Modules found in the pinned tree:

- Accounts
- Admin
- Advertising
- Artisans
- Catalog
- Customers
- Messaging
- Notifications
- Quotes
- Reels
- Requests
- Reviews
- Services

Jobs & Recruitment is a distinct product domain but its backend module was not present in this snapshot. It must not be represented as implemented.

### Shared packages

- `@amal/auth`: authentication-related shared code
- `@amal/errors`: shared error contracts
- `@amal/events`: event/outbox contracts
- `@amal/logging`: shared logging
- `@amal/schemas`: shared validation and domain schemas
- `@amal/ui`: shared frontend/API utilities and UI code

Shared packages are narrow contracts; they are not a central business-state runtime.

## Data and infrastructure

- Cloudflare Workers: backend runtime.
- Cloudflare D1: relational data store, accessed through the `DB` binding.
- SQL migrations: `apps/backend/migrations/`, applied in sequence.
- Wrangler configuration: `apps/backend/wrangler.toml`.
- Local, staging, production, and load-test D1 environments are intended to be isolated.
- R2/media storage and video transcoding are not assumed to be configured merely because Reels exists.

## Important architectural invariants

1. Keep the Modular Monolith for the current product; do not split services or databases without an approved, evidence-based decision.
2. Core remains presentation/navigation only.
3. Each app owns its domain behavior; avoid importing another app's runtime code.
4. Cross-module backend calls use public module APIs.
5. Authentication, authorization, roles, permissions, and admin protection are enforced server-side.
6. Use the outbox for bounded asynchronous work according to the accepted ADR; do not add a queue architecture by assumption.
7. Keep production D1 away from tests and restore drills.
8. Use additive, backward-compatible schema evolution and tested rollback.
9. Keep secrets out of source, browser bundles, and Manara.
10. Distinguish implemented code from approved but unfinished requirements.

## Repository map

```text
Amel/
├── CONSTITUTION.md
├── apps/
│   ├── core/
│   ├── customer/
│   ├── artisan/
│   ├── reels/
│   ├── advertising/
│   ├── admin/
│   └── backend/
│       ├── migrations/
│       └── src/modules/
├── shared/
│   ├── auth/
│   ├── errors/
│   ├── events/
│   ├── logging/
│   ├── schemas/
│   └── ui/
├── docs/
├── scripts/
└── .github/workflows/
```

## Build pipeline overview

1. Checkout the pinned source commit.
2. Install the exact dependency graph using the committed pnpm lockfile.
3. Run type checks, lint, architecture validation, configured tests, and builds.
4. Configure external services only in separately authorized environments.
5. Apply migrations only to the intended isolated database.
6. Deploy through the owner-approved CI/CD path with backups, environment gates, smoke checks, and rollback evidence.

The Manara bootstrap script performs steps 1–3 only. It does not provision or deploy infrastructure.
