import { beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { ConflictError, NotFoundError } from "@amal/errors";
import { CatalogService } from "../services/catalog.service";
import { CatalogRepository } from "../repositories/catalog.repository";

const plumbingId = "01ARZ3NDEKTSV4RRFFQ69G5F01";

async function clearDynamicCatalogRows() {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM catalog_search_fts"),
    env.DB.prepare("DELETE FROM service_items WHERE slug LIKE 'test-%' OR slug LIKE 'bulk-item-%'"),
    env.DB.prepare("DELETE FROM service_categories WHERE slug LIKE 'test-%'"),
    env.DB.prepare("DELETE FROM _outbox"),
  ]);
}

describe("Catalog service", () => {
  beforeEach(clearDynamicCatalogRows);

  it("lists the seeded bilingual taxonomy and category items", async () => {
    const catalog = new CatalogService(env.DB);
    const categories = await catalog.listCategories();
    expect(categories).toHaveLength(12);
    expect(categories[0].slug).toBe("plomberie");

    const category = await catalog.getCategoryBySlug("plomberie");
    expect(category.category.nameAr).toBe("السباكة");
    expect(category.items).toHaveLength(2);
    expect((await catalog.listItems(plumbingId)).length).toBe(2);
  });

  it("searches Arabic and French labels with a bounded LIKE query", async () => {
    const catalog = new CatalogService(env.DB);
    const french = await catalog.search({ q: "Plomberie", limit: 10 });
    expect(french.some(row => row.type === "category" && row.slug === "plomberie")).toBe(true);

    const arabic = await catalog.search({ q: "تسربات", limit: 10 });
    expect(arabic.some(row => row.type === "item" && row.slug === "reparation-fuites-eau")).toBe(true);
  });

  it("creates and updates categories and items with atomic Outbox events", async () => {
    const catalog = new CatalogService(env.DB);
    const parent = await catalog.createCategory({
      nameAr: "خدمات تجريبية",
      nameFr: "Services de test",
      slug: "test-parent",
      sortOrder: 100,
      isActive: true,
    });
    const child = await catalog.createCategory({
      nameAr: "خدمة فرعية",
      nameFr: "Service enfant",
      slug: "test-child",
      parentId: parent.id,
      sortOrder: 1,
      isActive: true,
    });

    await catalog.updateCategory(child.id, { nameFr: "Service enfant modifié", isActive: false });
    const item = await catalog.createItem({
      categoryId: parent.id,
      nameAr: "خدمة تجريبية",
      nameFr: "Service de test",
      slug: "test-item",
      sortOrder: 1,
      isActive: true,
    });
    await catalog.updateItem(item.id, { nameAr: "خدمة محدثة" });

    const categoryEvent = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM _outbox WHERE aggregate_id = ? AND event_type = 'Catalog.CategoryCreated'",
    ).bind(parent.id).first<{ total: number }>();
    const itemEvent = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM _outbox WHERE aggregate_id = ? AND event_type IN ('Catalog.ItemCreated', 'Catalog.ItemUpdated')",
    ).bind(item.id).first<{ total: number }>();
    expect(categoryEvent?.total).toBe(1);
    expect(itemEvent?.total).toBe(2);

    const stored = await env.DB.prepare("SELECT name_ar FROM service_items WHERE id = ?")
      .bind(item.id).first<{ name_ar: string }>();
    expect(stored?.name_ar).toBe("خدمة محدثة");
  });

  it("rejects duplicate slugs, missing categories and hierarchy cycles", async () => {
    const catalog = new CatalogService(env.DB);
    const parent = await catalog.createCategory({
      nameAr: "أب",
      nameFr: "Parent",
      slug: "test-parent",
      isActive: true,
      sortOrder: 0,
    });
    const child = await catalog.createCategory({
      nameAr: "ابن",
      nameFr: "Child",
      slug: "test-child",
      parentId: parent.id,
      isActive: true,
      sortOrder: 0,
    });

    await expect(catalog.createCategory({
      nameAr: "مكرر",
      nameFr: "Duplicate",
      slug: "test-parent",
      isActive: true,
      sortOrder: 0,
    })).rejects.toBeInstanceOf(ConflictError);
    await expect(catalog.createCategory({
      nameAr: "بلا أب",
      nameFr: "No parent",
      slug: "test-orphan",
      parentId: "01ARZ3NDEKTSV4RRFFQ69G5FAZ",
      isActive: true,
      sortOrder: 0,
    })).rejects.toBeInstanceOf(NotFoundError);
    await expect(catalog.updateCategory(parent.id, { parentId: child.id }))
      .rejects.toThrow("Category hierarchy cycle detected");
    await expect(catalog.createItem({
      categoryId: "01ARZ3NDEKTSV4RRFFQ69G5FAZ",
      nameAr: "خدمة",
      nameFr: "Service",
      slug: "test-orphan-item",
      isActive: true,
      sortOrder: 0,
    })).rejects.toBeInstanceOf(NotFoundError);
    await expect(catalog.getCategoryBySlug("missing-category"))
      .rejects.toBeInstanceOf(NotFoundError);
    await expect(catalog.updateCategory("01ARZ3NDEKTSV4RRFFQ69G5FAZ", { nameAr: "غير موجود" }))
      .rejects.toBeInstanceOf(NotFoundError);
    await expect(catalog.updateItem("01ARZ3NDEKTSV4RRFFQ69G5FAZ", { nameAr: "غير موجود" }))
      .rejects.toBeInstanceOf(NotFoundError);
  });

  it("switches to FTS5 and rebuilds the index after the 5,000-row threshold", async () => {
    await env.DB.prepare(
      `WITH RECURSIVE seq(x) AS (
         SELECT 1
         UNION ALL
         SELECT x + 1 FROM seq WHERE x < 5001
       )
       INSERT INTO service_items
       (id, category_id, name_ar, name_fr, slug, sort_order, is_active, created_at, updated_at)
       SELECT 'bulk-id-' || x, ?, 'خدمة جماعية ' || x, 'Bulk service ' || x,
              'bulk-item-' || x, x, 1, 0, 0
       FROM seq`,
    ).bind(plumbingId).run();

    const repository = new CatalogRepository(env.DB);
    await repository.runSearchMaintenance();
    const indexed = await env.DB.prepare("SELECT COUNT(*) AS total FROM catalog_search_fts")
      .first<{ total: number }>();
    expect(indexed?.total).toBeGreaterThan(5000);

    const results = await repository.search("Bulk", 5);
    expect(results).toHaveLength(5);
    expect(results.every(result => result.entity_type === "item")).toBe(true);
  }, 20_000);
});
