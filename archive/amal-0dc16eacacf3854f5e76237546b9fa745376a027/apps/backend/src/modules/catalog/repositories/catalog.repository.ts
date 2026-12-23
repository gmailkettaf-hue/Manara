import { ulid } from "ulid";
import { publishOutbox, publishOutboxIfChanged } from "@amal/events";
import type {
  CategoryCreateInput,
  CategoryUpdateInput,
  ItemCreateInput,
  ItemUpdateInput,
} from "../schema";

export interface CategoryRow {
  id: string;
  parent_id: string | null;
  name_ar: string;
  name_fr: string;
  slug: string;
  description_ar: string | null;
  description_fr: string | null;
  icon_key: string | null;
  sort_order: number;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface ItemRow {
  id: string;
  category_id: string;
  name_ar: string;
  name_fr: string;
  slug: string;
  description_ar: string | null;
  description_fr: string | null;
  sort_order: number;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface CatalogSearchRow {
  entity_type: "category" | "item";
  id: string;
  category_id: string;
  name_ar: string;
  name_fr: string;
  slug: string;
}

async function retryBusy<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/SQLITE_BUSY|database is locked/i.test(message) || attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 25 * (2 ** attempt)));
    }
  }
}

export class CatalogRepository {
  constructor(private readonly db: D1Database) {}

  listCategories(): Promise<D1Result<CategoryRow>> {
    return this.db.prepare(
      "SELECT * FROM service_categories WHERE is_active = 1 ORDER BY sort_order, name_ar LIMIT 5000",
    ).all<CategoryRow>();
  }

  getCategoryById(id: string): Promise<CategoryRow | null> {
    return this.db.prepare("SELECT * FROM service_categories WHERE id = ? LIMIT 1")
      .bind(id).first<CategoryRow>();
  }

  getItemById(id: string): Promise<ItemRow | null> {
    return this.db.prepare("SELECT * FROM service_items WHERE id = ? LIMIT 1")
      .bind(id).first<ItemRow>();
  }

  async getCategoryBySlug(slug: string): Promise<{ category: CategoryRow; items: ItemRow[] } | null> {
    const category = await this.db.prepare(
      "SELECT * FROM service_categories WHERE slug = ? AND is_active = 1 LIMIT 1",
    ).bind(slug).first<CategoryRow>();
    if (!category) return null;
    const items = await this.db.prepare(
      "SELECT * FROM service_items WHERE category_id = ? AND is_active = 1 ORDER BY sort_order, name_ar LIMIT 5000",
    ).bind(category.id).all<ItemRow>();
    return { category, items: items.results };
  }

  async listItems(categoryId?: string, limit = 50): Promise<ItemRow[]> {
    const result = categoryId
      ? await this.db.prepare(
        "SELECT i.* FROM service_items i INNER JOIN service_categories c ON c.id = i.category_id WHERE i.category_id = ? AND i.is_active = 1 AND c.is_active = 1 ORDER BY i.sort_order, i.name_ar LIMIT ?",
      ).bind(categoryId, limit).all<ItemRow>()
      : await this.db.prepare(
        "SELECT i.* FROM service_items i INNER JOIN service_categories c ON c.id = i.category_id WHERE i.is_active = 1 AND c.is_active = 1 ORDER BY i.sort_order, i.name_ar LIMIT ?",
      ).bind(limit).all<ItemRow>();
    return result.results;
  }

  async search(query: string, limit: number): Promise<CatalogSearchRow[]> {
    const count = await this.db.prepare(
      "SELECT (SELECT COUNT(*) FROM service_categories WHERE is_active = 1) + (SELECT COUNT(*) FROM service_items WHERE is_active = 1) AS total",
    ).first<{ total: number }>();

    if ((count?.total ?? 0) > 5000) {
      const indexed = await this.db.prepare("SELECT COUNT(*) AS total FROM catalog_search_fts")
        .first<{ total: number }>();
      if ((indexed?.total ?? 0) > 0) {
        const tokens = query.match(/[\p{L}\p{N}]+/gu) ?? [];
        if (tokens.length === 0) return [];
        const match = tokens.map(token => `${token}*`).join(" AND ");
        const result = await this.db.prepare(
          `SELECT f.entity_type, f.entity_id AS id, f.category_id, f.name_ar, f.name_fr,
             CASE WHEN f.entity_type = 'category' THEN c.slug ELSE i.slug END AS slug
           FROM catalog_search_fts f
           LEFT JOIN service_categories c ON f.entity_type = 'category' AND c.id = f.entity_id
           LEFT JOIN service_items i ON f.entity_type = 'item' AND i.id = f.entity_id
           WHERE catalog_search_fts MATCH ? AND (c.is_active = 1 OR i.is_active = 1)
           LIMIT ?`,
        ).bind(match, limit).all<CatalogSearchRow>();
        return result.results;
      }
    }

    const pattern = `%${query}%`;
    const result = await this.db.prepare(
      `SELECT * FROM (
         SELECT 'category' AS entity_type, id, id AS category_id, name_ar, name_fr, slug, sort_order
         FROM service_categories
         WHERE is_active = 1 AND (name_ar LIKE ? OR name_fr LIKE ?)
         UNION ALL
         SELECT 'item' AS entity_type, i.id, i.category_id, i.name_ar, i.name_fr, i.slug, i.sort_order
         FROM service_items i
         INNER JOIN service_categories c ON c.id = i.category_id
         WHERE i.is_active = 1 AND c.is_active = 1 AND (i.name_ar LIKE ? OR i.name_fr LIKE ?)
       )
       ORDER BY sort_order
       LIMIT 5000`,
    ).bind(pattern, pattern, pattern, pattern).all<CatalogSearchRow>();
    return result.results.slice(0, limit);
  }

  async createCategory(input: CategoryCreateInput): Promise<string> {
    const id = ulid();
    const now = Date.now();
    await retryBusy(() => this.db.batch([
      this.db.prepare(
        `INSERT INTO service_categories
         (id, parent_id, name_ar, name_fr, slug, description_ar, description_fr, icon_key, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        id, input.parentId ?? null, input.nameAr, input.nameFr, input.slug,
        input.descriptionAr ?? null, input.descriptionFr ?? null, input.iconKey ?? null,
        input.sortOrder, Number(input.isActive), now, now,
      ),
      ...publishOutbox(this.db, {
        id: ulid(),
        aggregateId: id,
        aggregateType: "CatalogCategory",
        eventType: "Catalog.CategoryCreated",
        schemaVersion: 1,
        partitionKey: id,
        payload: { categoryId: id, slug: input.slug },
        createdAt: now,
      }),
    ]));
    return id;
  }

  async updateCategory(id: string, input: CategoryUpdateInput): Promise<boolean> {
    const columns: Record<keyof CategoryUpdateInput, string> = {
      nameAr: "name_ar",
      nameFr: "name_fr",
      slug: "slug",
      descriptionAr: "description_ar",
      descriptionFr: "description_fr",
      parentId: "parent_id",
      iconKey: "icon_key",
      sortOrder: "sort_order",
      isActive: "is_active",
    };
    const keys = (Object.keys(input) as (keyof CategoryUpdateInput)[])
      .filter(key => input[key] !== undefined);
    if (keys.length === 0) return false;
    const values = keys.map(key => key === "isActive" ? Number(input[key]) : input[key]);
    const now = Date.now();
    const statement = this.db.prepare(
      `UPDATE service_categories SET ${keys.map(key => `${columns[key]} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
    ).bind(...values, now, id);
    const results = await retryBusy(() => this.db.batch([
      statement,
      ...publishOutboxIfChanged(this.db, {
        id: ulid(),
        aggregateId: id,
        aggregateType: "CatalogCategory",
        eventType: "Catalog.CategoryUpdated",
        schemaVersion: 1,
        partitionKey: id,
        payload: { categoryId: id, fields: keys },
        createdAt: now,
      }),
    ]));
    return results[0].meta.changes === 1;
  }

  async createItem(input: ItemCreateInput): Promise<string> {
    const id = ulid();
    const now = Date.now();
    await retryBusy(() => this.db.batch([
      this.db.prepare(
        `INSERT INTO service_items
         (id, category_id, name_ar, name_fr, slug, description_ar, description_fr, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        id, input.categoryId, input.nameAr, input.nameFr, input.slug,
        input.descriptionAr ?? null, input.descriptionFr ?? null,
        input.sortOrder, Number(input.isActive), now, now,
      ),
      ...publishOutbox(this.db, {
        id: ulid(),
        aggregateId: id,
        aggregateType: "CatalogItem",
        eventType: "Catalog.ItemCreated",
        schemaVersion: 1,
        partitionKey: input.categoryId,
        payload: { itemId: id, categoryId: input.categoryId, slug: input.slug },
        createdAt: now,
      }),
    ]));
    return id;
  }

  async updateItem(id: string, input: ItemUpdateInput): Promise<boolean> {
    const columns: Record<keyof ItemUpdateInput, string> = {
      categoryId: "category_id",
      nameAr: "name_ar",
      nameFr: "name_fr",
      slug: "slug",
      descriptionAr: "description_ar",
      descriptionFr: "description_fr",
      sortOrder: "sort_order",
      isActive: "is_active",
    };
    const keys = (Object.keys(input) as (keyof ItemUpdateInput)[])
      .filter(key => input[key] !== undefined);
    if (keys.length === 0) return false;
    const values = keys.map(key => key === "isActive" ? Number(input[key]) : input[key]);
    const now = Date.now();
    const statement = this.db.prepare(
      `UPDATE service_items SET ${keys.map(key => `${columns[key]} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
    ).bind(...values, now, id);
    const results = await retryBusy(() => this.db.batch([
      statement,
      ...publishOutboxIfChanged(this.db, {
        id: ulid(),
        aggregateId: id,
        aggregateType: "CatalogItem",
        eventType: "Catalog.ItemUpdated",
        schemaVersion: 1,
        partitionKey: id,
        payload: { itemId: id, fields: keys },
        createdAt: now,
      }),
    ]));
    return results[0].meta.changes === 1;
  }

  async runSearchMaintenance(): Promise<void> {
    const count = await this.db.prepare(
      "SELECT (SELECT COUNT(*) FROM service_categories WHERE is_active = 1) + (SELECT COUNT(*) FROM service_items WHERE is_active = 1) AS total",
    ).first<{ total: number }>();
    if ((count?.total ?? 0) <= 5000) {
      await retryBusy(() => this.db.prepare("DELETE FROM catalog_search_fts").run());
      return;
    }

    await retryBusy(() => this.db.batch([
      this.db.prepare("DELETE FROM catalog_search_fts"),
      this.db.prepare(
        `INSERT INTO catalog_search_fts (entity_type, entity_id, category_id, name_ar, name_fr)
         SELECT 'category', id, id, name_ar, name_fr FROM service_categories WHERE is_active = 1`,
      ),
      this.db.prepare(
        `INSERT INTO catalog_search_fts (entity_type, entity_id, category_id, name_ar, name_fr)
         SELECT 'item', i.id, i.category_id, i.name_ar, i.name_fr
         FROM service_items i INNER JOIN service_categories c ON c.id = i.category_id
         WHERE i.is_active = 1 AND c.is_active = 1`,
      ),
    ]));
  }
}
