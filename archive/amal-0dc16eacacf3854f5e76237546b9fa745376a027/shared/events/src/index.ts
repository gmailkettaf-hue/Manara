export interface OutboxEvent {
  id: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  schemaVersion: number;
  partitionKey: string;
  payload: unknown;
  metadata?: unknown;
  createdAt: number;
}

/** Prepares an outbox insert. The caller MUST include the returned statements in db.batch(). */
export function publishOutbox(db: D1Database, event: OutboxEvent): D1PreparedStatement[] {
  return [db.prepare(
    "INSERT INTO _outbox (id, aggregate_id, aggregate_type, event_type, schema_version, partition_key, payload, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(
    event.id, event.aggregateId, event.aggregateType, event.eventType,
    event.schemaVersion, event.partitionKey, JSON.stringify(event.payload),
    event.metadata === undefined ? null : JSON.stringify(event.metadata), event.createdAt,
  )];
}

/** Prepares an outbox insert only when the immediately preceding D1 statement changed one row. */
export function publishOutboxIfChanged(db: D1Database, event: OutboxEvent): D1PreparedStatement[] {
  return [db.prepare(
    "INSERT INTO _outbox (id, aggregate_id, aggregate_type, event_type, schema_version, partition_key, payload, metadata, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1",
  ).bind(
    event.id, event.aggregateId, event.aggregateType, event.eventType,
    event.schemaVersion, event.partitionKey, JSON.stringify(event.payload),
    event.metadata === undefined ? null : JSON.stringify(event.metadata), event.createdAt,
  )];
}
