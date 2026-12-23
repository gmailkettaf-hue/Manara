# Services
1. Purpose: lifecycle of accepted service orders.
2. Owned tables: service_orders.
3. Public API: registerServiceRoutes.
4. Commands/queries: list participant orders and change status.
5. Events: Services.StatusChanged.
6. Dependencies: Requests and Quotes.
7. DoD: participant authorization, lifecycle validation, Outbox.