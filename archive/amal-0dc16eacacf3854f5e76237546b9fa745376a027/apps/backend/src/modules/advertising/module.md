# Advertising module

Advertising owns advertiser campaigns, creative records, approval decisions, public delivery inventory, and impression/click measurement. CORE and Reels consume the versioned public inventory contract; they do not implement campaign rules.

## API
- Advertiser (active customer/artisan): create/list owned campaigns, add creatives, submit a campaign for review, and read owned campaign reports.
- Admin/super-admin with moderation permission: inspect pending campaigns and approve/reject them.
- Public consumers: read only approved, currently scheduled creatives from `GET /api/v1/advertising/inventory`.
- CORE/Reels delivery clients: record impression/click events with a `surface` discriminator through `POST /api/v1/advertising/events`.

Campaign and creative ownership is checked on every advertiser operation. Unapproved content is never returned by inventory. Budget is stored as a planning amount in minor currency units only; this module does not charge, reserve, transfer, or store funds. Asset bytes/storage are external to this migration; `assetId` is a reference only.

## State flow
Campaign: draft/rejected -> pending_review -> approved/rejected. Creative state follows campaign review. Public delivery requires approved campaign and creative, and current schedule window.

## Deferred deliberately
No payment provider, wallet, billing, ad auction, targeting profile, media upload provider, or fabricated analytics. More granular creative-level review, pause/resume operations, fraud controls and deduplicated impression policy can be added without changing CORE/Reels ownership boundaries.
