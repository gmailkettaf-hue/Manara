# Reels implementation plan

## Added in this branch
- Reels-owned content table and configurable one-active-free-Reel policy.
- Additive feed/read-model, likes/views, comments, publisher follows, and reporting tables.
- HTTP API for feed, details, comments, artisan draft/library, engagement, follows, reports, administrative publication review, report triage, and moderation audit retrieval.
- Backend registration and explicit table ownership.
- Current account status and current role membership checks for authenticated mutations.

## Added in moderation follow-up
- Protected admin report queue and status transitions (`pending` → `reviewing` → `resolved` / `dismissed`).
- Reels-owned moderation audit records with actor, prior/new status, optional note, and timestamp.
- Admin publication-review queue reads now go through the Reels repository.

## Frontend implementation checkpoint
- Independent Reels frontend package is implemented with a public discovery feed; visitors do not need an account to open the feed.
- Authentication is requested only for likes, comments, and the artisan library. The library renders publication/distribution state for the owner.
- Arabic RTL responsive interface, accessible sign-in dialog, and browser E2E coverage for public discovery and gated engagement are included.
- Media cards intentionally show an unavailable state. No playable URL, upload, or processing pipeline exists yet; no fake playable content is presented.

## Remaining release blockers
1. Media ADR and real upload/file validation/processing/transcoding/thumbnails/storage/playback/deletion/retention. No provider is activated here.
2. Processing worker that moves validated assets through processing to pending_review.
3. Complete media-aware frontend experience: vertical playback, upload workflow, media previews, and production-grade owner library controls.
4. Media-linked moderation, content scanning, and moderation evidence; report triage endpoints and append-only review audit are implemented.

## Release criteria
Not production-ready until blockers are closed and verified. Migrations remain additive and must be tested in isolated D1. No paid service or production change without explicit approval.

## Verification checkpoint
- Previous baseline CI run `51108254836` (run 474) passed typecheck, lint, architecture validation, unit/integration tests, E2E, and all-workspace build.
- Exact-head CI run `51273637624` for commit `8ab6f6097d68b792d1c0ae1a6401412a3e2b6d8b` passed typecheck, lint, D1/shell validation, durable-context validation, architecture validation, unit/integration tests, E2E tests (including public Reels feed and gated engagement), and all-workspace build.
- Production Pages deployment run `51274184072` completed successfully for merge commit `dca1e8f030e88384d9d04645d9e61a694f160b18`; the workflow built Reels, deployed project `amal-reels`, and verified `https://amal-reels.pages.dev/` by HTTP fetch and page-title check.
- This is a deployed public discovery frontend shell, not a claim that the full video product is commercially complete. Media upload/playback and processing blockers remain open.

## Media-provider decision (Constitution 6.7)
- No paid video provider is used, connected, provisioned, or configured during current development.
- Reels media contracts must remain provider-neutral. Do not add provider-specific Stream/R2 bindings, SDKs, credentials, buckets, or upload URLs now.
- Provider selection, connection, paid resources, and activation are deferred until commercial launch and require an explicit cost approval.
- Until then, the app must clearly represent media upload/playback as unavailable. Tests may use isolated test doubles only; never expose test media as published playable content.

