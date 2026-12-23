-- Reels product slice: denormalized feed, interactions, comments, follows and reports.
-- Media bytes and provider provisioning remain intentionally outside this migration.
ALTER TABLE reels ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0 CHECK (like_count >= 0);
ALTER TABLE reels ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0);
ALTER TABLE reels ADD COLUMN comment_count INTEGER NOT NULL DEFAULT 0 CHECK (comment_count >= 0);

CREATE TABLE reels_feed (
  reel_id TEXT PRIMARY KEY REFERENCES reels(id) ON DELETE CASCADE,
  publisher_type TEXT NOT NULL CHECK (publisher_type IN ('artisan','admin')),
  publisher_id TEXT NOT NULL,
  media_asset_id TEXT NOT NULL,
  caption TEXT,
  published_at INTEGER NOT NULL,
  distribution_ends_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_reels_feed_order ON reels_feed(published_at DESC, reel_id DESC);

CREATE TABLE reel_interactions (
  reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('like','view','share')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (reel_id,user_id,kind)
);
CREATE INDEX idx_reel_interactions_user ON reel_interactions(user_id,kind,created_at DESC);

CREATE TABLE reel_comments (
  id TEXT PRIMARY KEY,
  reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible','hidden','deleted')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_reel_comments_visible ON reel_comments(reel_id,status,created_at DESC);

CREATE TABLE reel_follows (
  follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  publisher_type TEXT NOT NULL CHECK (publisher_type IN ('artisan','admin')),
  publisher_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_id,publisher_type,publisher_id)
);
CREATE INDEX idx_reel_follows_publisher ON reel_follows(publisher_type,publisher_id,created_at DESC);

CREATE TABLE reel_reports (
  id TEXT PRIMARY KEY,
  reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('spam','harassment','misleading','copyright','unsafe','other')),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewing','resolved','dismissed')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(reel_id,reporter_id,status)
);
CREATE INDEX idx_reel_reports_review ON reel_reports(status,created_at DESC);
CREATE UNIQUE INDEX idx_reel_reports_active_unique ON reel_reports(reel_id,reporter_id) WHERE status IN ('pending','reviewing');
