# Notifications

1. Purpose: durable in-app notifications from domain events.
2. Owned tables: `notifications`, `notification_consumer_state`.
3. Public API: `registerNotificationRoutes` and `consumeOutboxNotifications`.
4. Commands/queries: list and mark own notifications read.
5. Events: consumes domain events from the shared Outbox.
6. Recipient contract: producers set an explicit `recipientId` for targeted events. Quote submission targets the customer; quote decisions and newly created service orders target the artisan; service status changes target the other participant. Conversation creation targets the participant who did not create it (`createdById` determines the other participant). The consumer retains legacy `customerId`/`userId` fallback only for older event payloads.
7. Reliability: event IDs are unique in the notifications table, consumption uses bounded batches, and notification reads are scoped to the authenticated user.
8. Dependencies: shared Outbox and Accounts.
9. DoD: idempotent consumption, bounded batches, recipient isolation and retention.
