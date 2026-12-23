# ADR-005: Media Strategy

- Status: Accepted for MVP.
- Date: 2026-12-20
- Context: R2 and media upload were explicitly deferred by the AMAL v6.1 constitution. Artisan portfolios would otherwise introduce storage, moderation, lifecycle and delivery dependencies.
- Decision: No image or file upload is implemented in MVP. Artisan profiles and service offerings contain no media URL or object-key fields. R2 is not provisioned or bound. Portfolio media is deferred until a superseding ADR defines storage, validation, moderation, deletion and delivery.
- Consequences: The first release remains independent of object storage and avoids orphaned media. Artisan profiles launch with text and location data only.
