# ADR-003: Outbox consumer model

- Status: Accepted
- Date: 2026-12-21
- Decision: use a bounded Cron-inline consumer for MVP; do not add Cloudflare Queues to the MVP deployment surface.
- Processing: each scheduled run reads at most 500 pending `_outbox` rows in creation order. Each event's notification insert (unique `event_id`) and transition to `published` occur in one D1 batch. Unsupported events are marked published without producing a notification. Failed batches remain pending for retry and are moved to the existing DLQ by Foundation maintenance after the retry/age policy.
- Rationale: keeps the Worker/D1 architecture and deployment bindings minimal while preserving idempotency and bounded work. A Queue consumer can replace this behind the module boundary after measured throughput justifies it.
- Consequences: delivery is at-least-once at the consumer boundary with database idempotency; no external push/SMS provider is part of MVP.