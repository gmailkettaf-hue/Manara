-- AMAL idempotency storage; expiration cleanup is scheduled maintenance.
CREATE TABLE IF NOT EXISTS _idempotency (
  key TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  response TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_idem_expiry ON _idempotency(expires_at);