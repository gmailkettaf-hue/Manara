-- AMAL MVP-FOUNDATION v1.2
CREATE TABLE IF NOT EXISTS _outbox (
  id TEXT PRIMARY KEY,
  aggregate_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  partition_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  metadata TEXT,
  created_at INTEGER NOT NULL,
  published_at INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON _outbox(partition_key, created_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_outbox_retention ON _outbox(status, published_at) WHERE status != 'pending';

CREATE TABLE IF NOT EXISTS _inbox (
  id TEXT PRIMARY KEY,
  source_module TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  processed_at INTEGER,
  error_message TEXT,
  CHECK ((status = 'pending' AND processed_at IS NULL) OR (status != 'pending' AND processed_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS _outbox_dlq (
  id TEXT PRIMARY KEY,
  aggregate_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload TEXT NOT NULL,
  metadata TEXT,
  created_at INTEGER NOT NULL,
  failed_at INTEGER NOT NULL,
  error_message TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 6
);