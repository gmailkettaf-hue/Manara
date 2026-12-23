-- 0015_reels.sql
-- Reels-owned content records. Media bytes remain outside D1; media provider is
-- intentionally not provisioned by this migration.
PRAGMA foreign_keys = ON;

CREATE TABLE reels (
  id TEXT PRIMARY KEY,
  publisher_type TEXT NOT NULL CHECK (publisher_type IN ('artisan', 'admin')),
  publisher_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  media_asset_id TEXT NOT NULL,
  caption TEXT,
  publication_state TEXT NOT NULL DEFAULT 'draft'
    CHECK (publication_state IN ('draft', 'processing', 'pending_review', 'published', 'rejected', 'deleted')),
  distribution_state TEXT NOT NULL DEFAULT 'paused'
    CHECK (distribution_state IN ('active', 'paused', 'expired', 'suspended')),
  is_free INTEGER NOT NULL DEFAULT 1 CHECK (is_free IN (0, 1)),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  distribution_started_at INTEGER,
  distribution_ends_at INTEGER,
  published_at INTEGER,
  deleted_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (distribution_ends_at IS NULL OR distribution_started_at IS NULL OR distribution_ends_at >= distribution_started_at),
  CHECK ((publication_state = 'deleted' AND is_active = 0 AND deleted_at IS NOT NULL)
      OR (publication_state != 'deleted' AND deleted_at IS NULL))
);

CREATE INDEX idx_reels_owner_library
  ON reels(publisher_type, publisher_id, created_at DESC);

CREATE INDEX idx_reels_public_feed
  ON reels(publication_state, distribution_state, is_active, created_at DESC);

CREATE INDEX idx_reels_distribution_expiry
  ON reels(distribution_state, distribution_ends_at)
  WHERE distribution_ends_at IS NOT NULL;
