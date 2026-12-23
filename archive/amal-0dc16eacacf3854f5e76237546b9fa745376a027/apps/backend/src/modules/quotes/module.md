# Quotes
1. Purpose: artisan quotes for customer requests.
2. Owned tables: quotes.
3. Public API: registerQuoteRoutes.
4. Commands/queries: submit quote, list request quotes, decide quote.
5. Events: Quotes.Submitted, Quotes.Decided.
6. Dependencies: Requests and Artisans.
7. DoD: role guards, request ownership, unique quote, transactional Outbox.