-- Advertising owns campaigns, creatives, approval and delivery measurement.
-- Budgets are planning metadata only: no wallet, payment or billing is created.
PRAGMA foreign_keys = ON;
CREATE TABLE advertising_campaigns (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 3 AND 120),
  objective TEXT NOT NULL CHECK(objective IN ('awareness','traffic','leads')),
  budget_minor INTEGER NOT NULL CHECK(budget_minor >= 0),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_review','approved','rejected','paused','completed')),
  review_note TEXT,
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK(ends_at > starts_at)
);
CREATE INDEX idx_ad_campaign_owner ON advertising_campaigns(owner_id,created_at DESC);
CREATE INDEX idx_ad_campaign_delivery ON advertising_campaigns(status,starts_at,ends_at);
CREATE TABLE advertising_creatives (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES advertising_campaigns(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 2 AND 120),
  asset_id TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_review','approved','rejected')),
  review_note TEXT,
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_ad_creative_campaign ON advertising_creatives(campaign_id,status);
CREATE TABLE advertising_events (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES advertising_campaigns(id) ON DELETE CASCADE,
  creative_id TEXT NOT NULL REFERENCES advertising_creatives(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK(event_type IN ('impression','click')),
  surface TEXT NOT NULL CHECK(surface IN ('core','reels')),
  occurred_at INTEGER NOT NULL
);
CREATE INDEX idx_ad_events_campaign ON advertising_events(campaign_id,event_type,occurred_at DESC);
