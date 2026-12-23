# ADR-004: Artisan Location Model

- Status: Accepted for MVP.
- Date: 2026-12-20
- Context: The initial marketplace launches in Sétif wilaya. Discovery needs a useful locality label without requiring precise geolocation or external map infrastructure.
- Decision: Every artisan profile stores a required Algerian commune name as free text normalized by the application. Latitude and longitude are optional and must be supplied together; latitude is constrained to -90..90 and longitude to -180..180. No geocoding provider or distance-ranking service is introduced in MVP.
- Consequences: Artisan onboarding works when precise coordinates are unavailable. Search can filter by commune; optional coordinates support later proximity features.
- Deferred: Commune canonicalization, wilaya/commune reference data, geocoding and distance ranking are outside MVP and require a later ADR.
