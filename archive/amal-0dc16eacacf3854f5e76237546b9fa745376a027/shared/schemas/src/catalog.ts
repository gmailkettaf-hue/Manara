import { z } from "zod";

export const catalogSlugSchema = z.string().trim().min(2).max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const categoryCreateSchema = z.object({
  nameAr: z.string().trim().min(2).max(100),
  nameFr: z.string().trim().min(2).max(100),
  slug: catalogSlugSchema,
  descriptionAr: z.string().trim().max(500).optional(),
  descriptionFr: z.string().trim().max(500).optional(),
  parentId: z.string().length(26).nullable().optional(),
  iconKey: z.string().trim().max(64).optional(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
}).strict();

export const categoryUpdateSchema = categoryCreateSchema.partial()
  .refine(value => Object.keys(value).length > 0, "At least one field is required");

export const itemCreateSchema = z.object({
  categoryId: z.string().length(26),
  nameAr: z.string().trim().min(2).max(120),
  nameFr: z.string().trim().min(2).max(120),
  slug: catalogSlugSchema,
  descriptionAr: z.string().trim().max(500).optional(),
  descriptionFr: z.string().trim().max(500).optional(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
}).strict();

export const itemUpdateSchema = itemCreateSchema.partial()
  .refine(value => Object.keys(value).length > 0, "At least one field is required");

export const catalogSearchSchema = z.object({
  q: z.string().trim().min(2).max(80),
  limit: z.coerce.number().int().min(1).max(50).default(20),
}).strict();

export const catalogItemsQuerySchema = z.object({
  categoryId: z.string().length(26).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict();

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type ItemCreateInput = z.infer<typeof itemCreateSchema>;
export type ItemUpdateInput = z.infer<typeof itemUpdateSchema>;
export type CatalogSearchInput = z.infer<typeof catalogSearchSchema>;
export type CatalogItemsQuery = z.infer<typeof catalogItemsQuerySchema>;
