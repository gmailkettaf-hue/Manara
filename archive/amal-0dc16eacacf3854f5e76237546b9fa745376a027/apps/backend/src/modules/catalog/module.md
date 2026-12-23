# Catalog Module

## 1. Purpose and ownership
Owns the curated service taxonomy used by customers and artisans. Catalog is read-only for public clients and writable only by administrators.

## 2. Owned database tables
- service_categories
- service_items
- catalog_search_fts

## 3. Public API exports
- registerCatalogRoutes(app)
- getCategoryById(db, id)
- searchCatalog(db, query, limit)
- runCatalogSearchMaintenance(db)

## 4. Commands and queries
Commands: create/update category, create/update catalog item, activate/deactivate records.
Queries: active category tree, category detail with items, active items by category, bilingual LIKE/FTS5 search.

## 5. Domain events
- Catalog.CategoryCreated
- Catalog.CategoryUpdated
- Catalog.ItemCreated
- Catalog.ItemUpdated

All mutations append Outbox events in the same D1 batch as the catalog write.

## 6. Dependencies and allowed cross-module calls
- Depends on Accounts only for the shared AuthGuard contract through the Accounts public index.
- No direct SQL against Accounts or any other module's tables.
- Public search uses bounded LIKE scans (maximum 5,000 rows). Once the combined catalog exceeds 5,000 rows, daily Cron refreshes the FTS5 index without triggers.

## 7. Test plan and Definition of Done
- Unit tests for bilingual query normalization and FTS tokenization.
- D1 integration for hierarchy constraints, unique slugs, category/item updates and FTS5 synchronization.
- Endpoint tests for public reads, search validation, admin role/permission guards and all applicable error statuses.
- DoD: all owned tables migrated and seeded; public reads work; admin mutations validate with shared Zod schemas; events are atomic; architecture and coverage gates pass.
