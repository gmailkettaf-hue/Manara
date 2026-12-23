# Reels Module

**Status:** Reels-owned schema, publication policy, repository, service, and authenticated HTTP API are implemented in the feature branch. Media upload/transcoding/storage, playback delivery, automated processing, and completion of the standalone frontend remain release blockers.

## Ownership
Reels owns `reels`, `reels_feed`, `reel_interactions`, `reel_comments`, `reel_follows`, and `reel_reports`, and `reel_moderation_audit`. Migration 0015 establishes content lifecycle; 0016 adds feed and engagement. `media_asset_id` is an opaque reference only; no provider is provisioned.

## Public API and behavior
Routes are registered by the backend composition root. The API supports feed and public detail reads, owner draft/library operations, likes, unique views, comments, reports, follows, and admin review. Authenticated mutations require the existing Accounts guard and check current account status and current role membership. Artisan ownership is checked against the authenticated publisher.

## Boundaries
Accounts owns identity; Artisans owns professional profiles; Admin owns administrative authorization. Reels does not write other modules’ tables or own requests, quotes, services, messaging, or payments. The current Artisans schema has no professional approval/suspension state, so this implementation does not claim such a check.

## Release blockers
A media ADR, upload authorization, file validation, processing/transcoding, durable storage, playback delivery, deletion/retention, operational monitoring, independent Reels frontend, media pipeline and full CI evidence are required before production readiness. No paid provider or production resource may be activated without explicit approval.

## Verification checkpoint
The exact feature-branch head `d7a08ec31c67b23cb234f846bfdac2249f678cd1` passed CI run `51108254836`: typecheck, lint, architecture validation, unit/integration tests, E2E, and workspace build. This is code-slice verification only, not media or production readiness.

## Remaining blockers
A provider-neutral media contract plus approved storage/transcoding provider, upload authorization and scanning, trusted processing worker, playable delivery, retention/deletion and monitoring remain unimplemented. A complete vertical-video client remains release work. Report triage and report-review audit are implemented; media-linked moderation remains blocked by the deferred media pipeline. No paid provider or production resource may be activated without explicit approval.

## Media-provider decision
Constitution 6.7: no paid media provider is connected or provisioned during current development. Keep future media integration behind provider-neutral contracts; do not add Stream/R2 SDKs, bindings, credentials, buckets, or upload endpoints that imply a working media service. Provider selection and activation are deferred to commercial launch after explicit cost approval. Until then, upload/processing/playback remain unavailable; test doubles are isolated to tests and must not appear as real published media.
