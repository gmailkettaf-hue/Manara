-- Rebuild the derived FTS5 index after restoring a D1 export.
-- D1's import-compatible export excludes virtual tables; canonical catalog
-- records remain in service_categories and service_items.
CREATE VIRTUAL TABLE IF NOT EXISTS catalog_search_fts USING fts5(
  entity_type UNINDEXED,
  entity_id UNINDEXED,
  category_id UNINDEXED,
  name_ar,
  name_fr,
  tokenize = 'unicode61'
);

DELETE FROM catalog_search_fts;

INSERT INTO catalog_search_fts (entity_type, entity_id, category_id, name_ar, name_fr)
SELECT 'category', id, id, name_ar, name_fr
FROM service_categories
WHERE is_active = 1
  AND (
    (SELECT COUNT(*) FROM service_categories WHERE is_active = 1)
    + (SELECT COUNT(*) FROM service_items WHERE is_active = 1)
  ) > 5000;

INSERT INTO catalog_search_fts (entity_type, entity_id, category_id, name_ar, name_fr)
SELECT 'item', i.id, i.category_id, i.name_ar, i.name_fr
FROM service_items i
INNER JOIN service_categories c ON c.id = i.category_id
WHERE i.is_active = 1
  AND c.is_active = 1
  AND (
    (SELECT COUNT(*) FROM service_categories WHERE is_active = 1)
    + (SELECT COUNT(*) FROM service_items WHERE is_active = 1)
  ) > 5000;
