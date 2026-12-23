# AMAL PROJECT MAP FOR AI
Snapshot: `0dc16eacacf3854f5e76237546b9fa745376a027`
Status: preliminary map from the pinned tree and preserved documents; validate every path against the eventual local archive.

## Product topology
| Product/app | Purpose | Ownership boundary |
|---|---|---|
| Core | Entry point, sponsored content presentation, app navigation | Presentation/navigation only |
| Customer | Customer-facing marketplace journey | Customer UI and flows |
| Artisan | Professional artisan workspace | Artisan UI and flows |
| Reels | Short-form video product | Independent product domain |
| Advertising | Advertising management/product experience | Advertising domain, not recruitment |
| Admin | Protected operational/admin interface | Privileged UI |

Core composition is specified as 60% advertising surface and 40% app entry/navigation. Core must not become the owner of Customer, Artisan, Reels, or Advertising business rules.

## Backend domains observed in the pinned snapshot
accounts, admin, advertising, artisans, catalog, customers, messaging, notifications, quotes, reels, requests, reviews, services.

The Jobs & Recruitment domain is described in project intent but a corresponding backend module was not found in the pinned tree inventory. Treat as a gap, not an implemented module.

## Shared packages observed
auth, errors, events, logging, schemas, ui.

## Runtime and data
- Frontend: React 18, Vite, TypeScript.
- Backend: Cloudflare Workers, Hono, Zod.
- Database: Cloudflare D1 with 18 SQL migrations in this snapshot.
- Workspace: pnpm monorepo; Node.js 22 and pnpm 9.15.0.
- Media and video capabilities may require external object storage/transcoding services; existence of Reels code is not proof of configured media infrastructure.

## Primary code navigation
- Frontends: `apps/<app-name>/`
- Backend modules: `apps/backend/src/modules/<module>/`
- Backend migrations: `apps/backend/migrations/`
- Shared packages: `shared/<package>/`
- Root workspace: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`
- Runtime configuration: `apps/backend/wrangler.toml`
- CI/deployment: `.github/workflows/`
- Architecture and operations docs: `docs/`
- Authoritative product rules: `CONSTITUTION.md`

## Trace one feature end-to-end
For any feature, locate and connect:
1. Screen/component and route.
2. Frontend API call and request/response types.
3. Backend HTTP route and validation schema.
4. Module service and repository.
5. Database migration and constraints.
6. Events/outbox/jobs if asynchronous.
7. Tests at each relevant layer.
8. External bindings, secrets (names only), and provider dependencies.

## Known architectural warnings
- The backend is a Modular Monolith; avoid introducing service-to-service network calls between modules.
- Do not allow cross-module imports into private repositories/services.
- Reels must not be coupled to Artisan ownership.
- Core must remain thin.
- Planned capabilities must be labelled separately from implemented ones.
