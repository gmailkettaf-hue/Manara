# AMAL API Conventions

- Base path: /api/v1.
- Pagination is cursor-based; response shape: items and next_cursor.
- Sensitive mutations in Quotes and Services require Idempotency-Key (ULID), retained for 24 hours.
- Error responses use the constitution RFC 7807-style envelope.
- Validate all input with shared Zod schemas.