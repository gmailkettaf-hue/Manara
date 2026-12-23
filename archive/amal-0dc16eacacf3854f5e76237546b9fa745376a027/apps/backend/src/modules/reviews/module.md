# Reviews
1. Purpose: verified customer feedback for completed services.
2. Owned tables: reviews.
3. Public API: registerReviewRoutes.
4. Commands/queries: create one review per completed service and list artisan reviews.
5. Events: Reviews.Created.
6. Dependencies: Services and Accounts.
7. DoD: completed-service ownership, unique review, rating validation, Outbox.

Customer review history is exposed through `GET /api/v1/reviews/me`, scoped to the authenticated customer. The endpoint returns only that customer's submitted reviews and supports the customer workspace's completed-service review state.
