import { z } from "zod";

export const roleSchema = z.enum(["customer", "artisan", "admin", "super_admin"]);
export type Role = z.infer<typeof roleSchema>;
