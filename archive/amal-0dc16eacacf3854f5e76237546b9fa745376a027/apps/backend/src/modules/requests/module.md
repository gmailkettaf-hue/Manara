# Requests
1. Purpose: customer service requests.
2. Owned tables: service_requests, request_artisans.
3. Public API: registerRequestRoutes.
4. Commands/queries: create and list own requests.
5. Events: Requests.Created.
6. Dependencies: Accounts, Customers, Catalog, Artisans.
7. DoD: auth, customer role, validation, ownership, transactional Outbox.