# Artisans

1. Purpose: manage artisan professional profiles and their service offerings.
2. Owned tables: artisan_profiles, artisan_service_offerings.
3. Public API: registerArtisanRoutes; getArtisanProfile; listArtisanOfferings.
4. Commands/queries: read/update own profile; create/list/deactivate own offerings.
5. Events: Artisans.ProfileUpdated, Artisans.OfferingCreated, Artisans.OfferingDeactivated.
6. Dependencies: Accounts owns identity; Catalog owns category/item references. No direct cross-module SQL writes.
7. Tests/DoD: authentication, artisan role and permission guards; input validation; ownership isolation; paired coordinates; price constraints; Outbox statements in same D1 batch; no media fields or R2 dependency.