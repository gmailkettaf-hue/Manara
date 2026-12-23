const BATCH_LIMIT = 500;
const SIX_HOURS = 6 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const SEVEN_DAYS = 7 * DAY;
const THIRTY_DAYS = 30 * DAY;

/**
 * Performs bounded retention and dead-letter maintenance.
 * Event delivery is deliberately not implemented here: its consumer model
 * is governed by ADR-003 and must be settled before Notifications.
 */
export async function runMaintenance(db: D1Database, now = Date.now()): Promise<void> {
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO _outbox_dlq
      (id, aggregate_id, aggregate_type, event_type, schema_version, payload, metadata, created_at, failed_at, error_message, attempts)
      SELECT id, aggregate_id, aggregate_type, event_type, schema_version, payload, metadata, created_at, ?, COALESCE(last_error, 'retry limit or stale event'), attempts
      FROM _outbox
      WHERE (status = 'failed' AND attempts >= 6) OR (status = 'pending' AND created_at < ?)
      ORDER BY created_at LIMIT ${BATCH_LIMIT}`).bind(now, now - SIX_HOURS),
    db.prepare(`DELETE FROM _outbox
      WHERE id IN (
        SELECT id FROM _outbox
        WHERE (status = 'failed' AND attempts >= 6) OR (status = 'pending' AND created_at < ?)
        ORDER BY created_at LIMIT ${BATCH_LIMIT}
      )`).bind(now - SIX_HOURS),
    db.prepare(`DELETE FROM _outbox WHERE id IN (
      SELECT id FROM _outbox WHERE status = 'published' AND published_at < ?
      ORDER BY published_at LIMIT ${BATCH_LIMIT}
    )`).bind(now - DAY),
    db.prepare(`DELETE FROM _inbox WHERE id IN (
      SELECT id FROM _inbox WHERE status = 'processed' AND processed_at < ?
      ORDER BY processed_at LIMIT ${BATCH_LIMIT}
    )`).bind(now - SEVEN_DAYS),
    db.prepare(`DELETE FROM _outbox_dlq WHERE id IN (
      SELECT id FROM _outbox_dlq WHERE failed_at < ?
      ORDER BY failed_at LIMIT ${BATCH_LIMIT}
    )`).bind(now - THIRTY_DAYS),
    db.prepare(`DELETE FROM _idempotency WHERE key IN (
      SELECT key FROM _idempotency WHERE expires_at < ?
      ORDER BY expires_at LIMIT ${BATCH_LIMIT}
    )`).bind(now),
  ]);
}
