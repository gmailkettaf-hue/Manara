import { BadRequestError, ConflictError, NotFoundError } from "@amal/errors";
import type {
  CategoryCreateInput,
  CategoryUpdateInput,
  CatalogSearchInput,
  ItemCreateInput,
  ItemUpdateInput,
} from "../schema";
import { CatalogRepository, type CategoryRow, type ItemRow } from "../repositories/catalog.repository";

function categoryView(row: CategoryRow) {
  return {
    id: row.id,
    parentId: row.parent_id,
    nameAr: row.name_ar,
    nameFr: row.name_fr,
    slug: row.slug,
    descriptionAr: row.description_ar,
    descriptionFr: row.description_fr,
    iconKey: row.icon_key,
    sortOrder: row.sort_order,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function itemView(row: ItemRow) {
  return {
    id: row.id,
    categoryId: row.category_id,
    nameAr: row.name_ar,
    nameFr: row.name_fr,
    slug: row.slug,
    descriptionAr: row.description_ar,
    descriptionFr: row.description_fr,
    sortOrder: row.sort_order,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function translateConstraintError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  if (/UNIQUE constraint failed: service_categories\.slug|UNIQUE constraint failed: service_items\.slug/i.test(message)) {
    throw new ConflictError("A catalog record with this slug already exists");
  }
  if (/FOREIGN KEY constraint failed/i.test(message)) {
    throw new NotFoundError("The referenced category does not exist");
  }
  throw error;
}

export class CatalogService {
  private readonly repository: CatalogRepository;

  constructor(db: D1Database) {
    this.repository = new CatalogRepository(db);
  }

  async listCategories() {
    const result = await this.repository.listCategories();
    return result.results.map(categoryView);
  }

  async getCategoryBySlug(slug: string) {
    const result = await this.repository.getCategoryBySlug(slug);
    if (!result) throw new NotFoundError("Catalog category not found");
    return {
      category: categoryView(result.category),
      items: result.items.map(itemView),
    };
  }

  async listItems(categoryId?: string, limit = 50) {
    if (categoryId) {
      const category = await this.repository.getCategoryById(categoryId);
      if (!category || !category.is_active) throw new NotFoundError("Catalog category not found");
    }
    const result = await this.repository.listItems(categoryId, limit);
    return result.map(itemView);
  }

  async search(input: CatalogSearchInput) {
    const rows = await this.repository.search(input.q, input.limit);
    return rows.map(row => ({
      type: row.entity_type,
      id: row.id,
      categoryId: row.category_id,
      nameAr: row.name_ar,
      nameFr: row.name_fr,
      slug: row.slug,
    }));
  }

  async createCategory(input: CategoryCreateInput): Promise<{ id: string }> {
    if (input.parentId) {
      const parent = await this.repository.getCategoryById(input.parentId);
      if (!parent || !parent.is_active) throw new NotFoundError("Parent category not found");
    }
    try {
      return { id: await this.repository.createCategory(input) };
    } catch (error) {
      translateConstraintError(error);
    }
  }

  async updateCategory(id: string, input: CategoryUpdateInput): Promise<void> {
    const existing = await this.repository.getCategoryById(id);
    if (!existing) throw new NotFoundError("Catalog category not found");

    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === id) throw new BadRequestError("A category cannot be its own parent");
      let parent = await this.repository.getCategoryById(input.parentId);
      if (!parent || !parent.is_active) throw new NotFoundError("Parent category not found");
      while (parent.parent_id) {
        if (parent.parent_id === id) throw new BadRequestError("Category hierarchy cycle detected");
        const next = await this.repository.getCategoryById(parent.parent_id);
        if (!next) break;
        parent = next;
      }
    }

    try {
      const updated = await this.repository.updateCategory(id, input);
      if (!updated) throw new NotFoundError("Catalog category not found");
    } catch (error) {
      translateConstraintError(error);
    }
  }

  async createItem(input: ItemCreateInput): Promise<{ id: string }> {
    const category = await this.repository.getCategoryById(input.categoryId);
    if (!category || !category.is_active) throw new NotFoundError("Catalog category not found");
    try {
      return { id: await this.repository.createItem(input) };
    } catch (error) {
      translateConstraintError(error);
    }
  }

  async updateItem(id: string, input: ItemUpdateInput): Promise<void> {
    const existing = await this.repository.getItemById(id);
    if (!existing) throw new NotFoundError("Catalog item not found");
    if (input.categoryId) {
      const category = await this.repository.getCategoryById(input.categoryId);
      if (!category || !category.is_active) throw new NotFoundError("Catalog category not found");
    }
    try {
      const updated = await this.repository.updateItem(id, input);
      if (!updated) throw new NotFoundError("Catalog item not found");
    } catch (error) {
      translateConstraintError(error);
    }
  }
}

export async function runCatalogSearchMaintenance(db: D1Database): Promise<void> {
  return new CatalogRepository(db).runSearchMaintenance();
}
