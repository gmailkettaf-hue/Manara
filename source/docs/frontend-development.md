# Frontend development

AMAL contains six independent React/Vite frontend workspaces in one pnpm monorepo. Each app is built and deployed independently; Core is a navigation/presentation shell and does not host sibling app runtimes.

## Applications and local commands

| Application | Workspace | Start command | Current test status |
|---|---|---|---|
| Core | `@amal/core` | `pnpm dev:core` | No app-level test script verified |
| Customer | `@amal/customer` | `pnpm dev:customer` | Vitest component tests |
| Artisan | `@amal/artisan` | `pnpm dev:artisan` | Vitest component tests |
| Reels | `@amal/reels` | `pnpm dev:reels` | No app-level test script verified |
| Advertising | `@amal/advertising` | `pnpm dev:advertising` | No app-level test script verified |
| Admin | `@amal/admin` | `pnpm dev:admin` | Vitest component tests |

Run the backend separately with `pnpm dev:backend`. The Vite development servers proxy `/api/*` to `http://127.0.0.1:8787` where configured. Do not assume every app has identical API or test wiring; inspect its Vite and Vitest configuration before changing it.

## API configuration

The Customer, Artisan and Admin workspaces use the shared `@amal/ui` API client. Other workspaces may consume shared UI/API capabilities only through declared package contracts.

For hosted environments, set `VITE_API_BASE_URL` at frontend build time when the API is on a different origin. It must be a base URL without a trailing slash. When same-origin routing forwards `/api/*` to the Worker, leave it unset.

Never put secrets in `VITE_*` variables: Vite embeds them in browser bundles.

## Build and verification

- Build all workspaces: `pnpm build`
- Typecheck all configured projects: `pnpm typecheck`
- Run configured unit/component tests: `pnpm test`
- Run browser tests: `pnpm test:e2e`
- Validate architecture boundaries: `pnpm validate:arch`

A successful aggregate command does not prove an app has meaningful tests if that workspace has no test script. Check each package's `package.json` and test configuration.

## Application boundaries

- Core performs presentation and full-page navigation only; it must not own business rules or import sibling app runtime code.
- Customer, Artisan, Reels, Advertising and Admin remain independently buildable frontend packages.
- Shared packages are narrow build-time contracts, not a shared business-state runtime.
- Use full-page navigation between apps in the same tab; do not introduce iframe or module federation without an approved architecture decision.

## PWA status

Constitution §3.4 requires silent, safe updates for every installable AMAL app. The inspected repository currently contains a manifest and service worker under Core only; equivalent assets and automated update/rollback tests were not verified for Customer, Artisan, Reels, Advertising or Admin. Do not claim all-app PWA update parity until each app has its own verified manifest/service-worker behavior and failure-safe update tests.

## Browser tests and product journeys

The existing Playwright suite exercises configured app entry points and selected workflows. Its presence does not prove full production integration: tests that intercept API calls verify frontend behavior, not live OTP delivery, SMS provider operation, or production authorization. Keep those claims separate in release evidence.

See `docs/maintainability-hardening.md` for the current gap register and acceptance criteria.
