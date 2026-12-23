-- Reels moderation review audit. Additive only; never applied automatically.
CREATE TABLE reel_moderation_audit (
 id TEXT PRIMARY KEY,
 report_id TEXT NOT NULL REFERENCES reel_reports(id) ON DELETE RESTRICT,
 reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 from_status TEXT NOT NULL CHECK (from_status IN ('pending','reviewing')),
 to_status TEXT NOT NULL CHECK (to_status IN ('reviewing','resolved','dismissed')),
 note TEXT,
 created_at INTEGER NOT NULL
);
CREATE INDEX idx_reel_moderation_audit_report ON reel_moderation_audit(report_id,created_at DESC);
CREATE INDEX idx_reel_moderation_audit_actor ON reel_moderation_audit(actor_id,created_at DESC);
