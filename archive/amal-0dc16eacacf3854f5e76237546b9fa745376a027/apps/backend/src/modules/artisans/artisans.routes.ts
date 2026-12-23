import { Hono, type Context } from "hono";
import { ValidationError } from "@amal/errors";
import { emptyInputSchema } from "@amal/schemas";
import { validateInput } from "../../http";
import type { AppEnv } from "../../types";
import { accountsAuth } from "../accounts";
import { ArtisansService } from "./services/artisans.service";
import { artisanOfferingCreateSchema, artisanProfileUpdateSchema, artisanSearchSchema, type ArtisanOfferingCreateInput, type ArtisanProfileUpdateInput, type ArtisanSearchInput } from "./schema";
function svc(c:Context<AppEnv>){return new ArtisansService(c.env.DB);}
function idParam(c:Context<AppEnv>){const id=c.req.param("id")??"";if(!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id))throw new ValidationError([{field:"id",code:"invalid_format"}]);return id;}
export function registerArtisanRoutes(app:Hono<AppEnv>){
  app.get("/api/v1/artisans", validateInput(artisanSearchSchema, "query"), async c => {
    const input = c.get("validatedInput") as ArtisanSearchInput;
    const conditions = ["p.is_available = 1", "o.is_active = 1"];
    const values: (string | number)[] = [];
    if (input.commune) { conditions.push("p.commune = ?"); values.push(input.commune); }
    if (input.categoryId) { conditions.push("o.category_id = ?"); values.push(input.categoryId); }
    if (input.q) { conditions.push("(p.display_name LIKE ? OR p.bio LIKE ? OR o.title LIKE ? OR o.description LIKE ?)"); const term = "%" + input.q + "%"; values.push(term, term, term, term); }
    const rows = await c.env.DB.prepare("SELECT p.user_id,p.display_name,p.bio,p.commune,p.years_experience,o.id AS offering_id,o.category_id,o.item_id,o.title,o.description,o.price_min,o.price_max,o.price_type FROM artisan_profiles p JOIN artisan_service_offerings o ON o.artisan_id=p.user_id WHERE " + conditions.join(" AND ") + " ORDER BY p.created_at DESC LIMIT ?")
      .bind(...values, input.limit).all();
    return c.json({ artisans: rows.results });
  });

 const base="/api/v1/artisans/me", auth=accountsAuth.requireAuth(), role=accountsAuth.requireRole(["artisan"]), permission=accountsAuth.requirePermission("artisans:profile:manage");
 app.get(base,auth,role,permission,validateInput(emptyInputSchema,"none"),async c=>c.json(await svc(c).getProfile(c.get("auth").userId)));
 app.patch(base,auth,role,permission,validateInput(artisanProfileUpdateSchema),async c=>c.json(await svc(c).updateProfile(c.get("auth").userId,c.get("validatedInput") as ArtisanProfileUpdateInput)));
 app.get(base+"/offerings",auth,role,permission,validateInput(emptyInputSchema,"none"),async c=>c.json({offerings:await svc(c).listOfferings(c.get("auth").userId)}));
 app.post(base+"/offerings",auth,role,permission,validateInput(artisanOfferingCreateSchema),async c=>c.json(await svc(c).createOffering(c.get("auth").userId,c.get("validatedInput") as ArtisanOfferingCreateInput),201));
 app.delete(base+"/offerings/:id",auth,role,permission,validateInput(emptyInputSchema,"none"),async c=>{await svc(c).deactivateOffering(c.get("auth").userId,idParam(c));return c.body(null,204);});
}