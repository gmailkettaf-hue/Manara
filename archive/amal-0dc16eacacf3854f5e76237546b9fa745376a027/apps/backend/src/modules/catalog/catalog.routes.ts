import { Hono, type Context } from "hono";
import { ValidationError } from "@amal/errors";
import {
  catalogItemsQuerySchema,
  catalogSearchSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  emptyInputSchema,
  itemCreateSchema,
  itemUpdateSchema,
  catalogSlugSchema,
  type CatalogItemsQuery,
  type CatalogSearchInput,
  type CategoryCreateInput,
  type CategoryUpdateInput,
  type ItemCreateInput,
  type ItemUpdateInput,
} from "./schema";
import { validateInput } from "../../http";
import type { AppEnv } from "../../types";
import { accountsAuth } from "../accounts";
import { CatalogService } from "./services/catalog.service";

function service(context: Context<AppEnv>): CatalogService {
  return new CatalogService(context.env.DB);
}

function categoryIdParam(context: Context<AppEnv>): string {
  const id = context.req.param("id") ?? "";
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) {
    throw new ValidationError([{ field: "id", code: "invalid_format" }]);
  }
  return id;
}

function itemIdParam(context: Context<AppEnv>): string {
  const id = context.req.param("id") ?? "";
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) {
    throw new ValidationError([{ field: "id", code: "invalid_format" }]);
  }
  return id;
}

export function registerCatalogRoutes(app: Hono<AppEnv>): void {
  const base = "/api/v1/catalog";

  app.get(`${base}/categories`, validateInput(emptyInputSchema, "none"), async context =>
    context.json({ categories: await service(context).listCategories() }, 200),
  );

  app.get(`${base}/categories/:slug`, async context => {
    const slug = catalogSlugSchema.safeParse(context.req.param("slug"));
    if (!slug.success) throw new ValidationError([{ field: "slug", code: "invalid_format" }]);
    return context.json(await service(context).getCategoryBySlug(slug.data), 200);
  });

  app.get(
    `${base}/items`,
    validateInput(catalogItemsQuerySchema, "query"),
    async context => {
      const query = context.get("validatedInput") as CatalogItemsQuery;
      return context.json({ items: await service(context).listItems(query.categoryId, query.limit) }, 200);
    },
  );

  app.get(
    `${base}/search`,
    validateInput(catalogSearchSchema, "query"),
    async context => {
      const query = context.get("validatedInput") as CatalogSearchInput;
      return context.json({ results: await service(context).search(query) }, 200);
    },
  );

  app.post(
    `${base}/categories`,
    accountsAuth.requireAuth(),
    accountsAuth.requireRole(["admin", "super_admin"]),
    accountsAuth.requirePermission("catalog:manage"),
    validateInput(categoryCreateSchema),
    async context => context.json(
      await service(context).createCategory(context.get("validatedInput") as CategoryCreateInput),
      201,
    ),
  );

  app.patch(
    `${base}/categories/:id`,
    accountsAuth.requireAuth(),
    accountsAuth.requireRole(["admin", "super_admin"]),
    accountsAuth.requirePermission("catalog:manage"),
    validateInput(categoryUpdateSchema),
    async context => {
      await service(context).updateCategory(
        categoryIdParam(context),
        context.get("validatedInput") as CategoryUpdateInput,
      );
      return context.body(null, 204);
    },
  );

  app.post(
    `${base}/items`,
    accountsAuth.requireAuth(),
    accountsAuth.requireRole(["admin", "super_admin"]),
    accountsAuth.requirePermission("catalog:manage"),
    validateInput(itemCreateSchema),
    async context => context.json(
      await service(context).createItem(context.get("validatedInput") as ItemCreateInput),
      201,
    ),
  );

  app.patch(
    `${base}/items/:id`,
    accountsAuth.requireAuth(),
    accountsAuth.requireRole(["admin", "super_admin"]),
    accountsAuth.requirePermission("catalog:manage"),
    validateInput(itemUpdateSchema),
    async context => {
      await service(context).updateItem(
        itemIdParam(context),
        context.get("validatedInput") as ItemUpdateInput,
      );
      return context.body(null, 204);
    },
  );
}
