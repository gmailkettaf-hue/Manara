# Local development

## Requirements

- Node.js 22
- pnpm 9.15.0

## Install

From the repository root:

```sh
pnpm install --frozen-lockfile
```

## Configure the local backend

Copy `apps/backend/.dev.vars.example` to `apps/backend/.dev.vars` and replace the placeholder with a random secret of at least 32 characters. Never commit `.dev.vars` or real secrets.

Start the backend:

```sh
pnpm dev:backend
```

## Run any frontend

Each frontend has its own development command. Run the backend in one terminal and the selected app in another:

```sh
pnpm dev:core
pnpm dev:customer
pnpm dev:artisan
pnpm dev:reels
pnpm dev:advertising
pnpm dev:admin
```

You only need to run the app you are working on, unless testing navigation or integration across apps.

## Verification commands

```sh
pnpm typecheck
pnpm lint
pnpm validate:arch
pnpm test
pnpm test:e2e
pnpm build
```

A command passing only proves the checks actually configured for that command. Check each workspace for a test script before assuming it has test coverage. See `docs/frontend-development.md` and `docs/maintainability-hardening.md`.

## OTP safety

The fixed OTP code `000000` is available only in `dev` and automated tests. It is never an acceptable production OTP delivery mechanism. Production and staging must use a verified SMS provider selected through an updated ADR-002. Keep registration and OTP fail-closed outside development/test until provider integration and abuse controls are verified.
