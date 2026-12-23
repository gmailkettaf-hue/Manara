import { z } from "zod";
const coordinatesPaired = (v: { latitude?: number | null; longitude?: number | null }) =>
  (v.latitude == null) === (v.longitude == null);
export const artisanProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  commune: z.string().trim().min(2).max(100).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  yearsExperience: z.number().int().min(0).max(60).optional(),
  isAvailable: z.boolean().optional(),
}).strict().refine(v => Object.keys(v).length > 0, "At least one field is required")
  .refine(coordinatesPaired, { message: "Latitude and longitude must be provided together", path: ["latitude"] });
export const artisanOfferingCreateSchema = z.object({
  categoryId: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/),
  itemId: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/).nullable().optional(),
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  priceMin: z.number().int().min(0).nullable().optional(),
  priceMax: z.number().int().min(0).nullable().optional(),
  priceType: z.enum(["fixed","starting_at","quote"]).default("quote"),
}).strict().refine(v => v.priceMax == null || v.priceMin != null && v.priceMax >= v.priceMin, {
  message: "priceMax must be greater than or equal to priceMin", path: ["priceMax"],
});
export type ArtisanProfileUpdateInput = z.infer<typeof artisanProfileUpdateSchema>;
export type ArtisanOfferingCreateInput = z.infer<typeof artisanOfferingCreateSchema>;
export const artisanSearchSchema = z.object({
  commune: z.string().trim().min(2).max(100).optional(),
  categoryId: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/).optional(),
  q: z.string().trim().min(2).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ArtisanSearchInput = z.infer<typeof artisanSearchSchema>;
