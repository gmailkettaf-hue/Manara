import { Hono, type Context } from "hono";
import { ulid } from "ulid";
import { z } from "zod";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@amal/errors";
import { validateInput } from "../../http";
import type { AppEnv } from "../../types";
import { accountsAuth, getAccountById } from "../accounts";
import { AdvertisingService } from "./services/advertising.service";

export const advertisingCampaignInputSchema = z.object({
  name: z.string().trim().min(3).max(120),
  objective: z.enum(["awareness", "traffic", "leads"]),
  budgetMinor: z.number().int().min(0).max(2_000_000_000),
  startsAt: z.number().int().positive(),
  endsAt: z.number().int().positive(),
}).strict().refine(v => v.endsAt > v.startsAt, { path: ["endsAt"], message: "invalid_range" });
export const advertisingCreativeInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  assetId: z.string().trim().min(1).max(160),
  destinationUrl: z.string().url().max(2048).refine(value => value.startsWith("https://"), "https_required"),
}).strict();
export const advertisingReviewInputSchema = z.object({ decision: z.enum(["approve", "reject"]), note: z.string().trim().max(1000).optional() }).strict();
export const advertisingEventInputSchema = z.object({ creativeId: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/), event: z.enum(["impression", "click"]), surface: z.enum(["core", "reels"]) }).strict();
type CampaignInput = z.infer<typeof advertisingCampaignInputSchema>;
type CreativeInput = z.infer<typeof advertisingCreativeInputSchema>;

function idParam(c: Context<AppEnv>, key = "id"): string {
  const id = c.req.param(key) ?? "";
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) throw new ValidationError([{ field: key, code: "invalid_format" }]);
  return id;
}
async function activeUser(c: Context<AppEnv>) {
  const account = await getAccountById(c.env.DB, c.get("auth").userId);
  if (!account || account.user.status !== "active") throw new ForbiddenError("Active account required");
  return account;
}
async function ownedCampaign(c: Context<AppEnv>, id: string) {
  const row = await c.env.DB.prepare("SELECT * FROM advertising_campaigns WHERE id=?").bind(id).first<Record<string, unknown>>();
  if (!row) throw new NotFoundError("Campaign not found");
  if (row.owner_id !== c.get("auth").userId) throw new ForbiddenError("Campaign owner required");
  return row;
}
export function registerAdvertisingRoutes(app: Hono<AppEnv>): void {
  const base = "/api/v1/advertising";
  const auth = accountsAuth.requireAuth();
  const advertiser = accountsAuth.requireRole(["customer", "artisan"]);
  const admin = accountsAuth.requireRole(["admin", "super_admin"]);
  const moderate = accountsAuth.requirePermission("admin:moderation:manage");

  app.post(base + "/campaigns", auth, advertiser, validateInput(advertisingCampaignInputSchema), async c => {
    await activeUser(c);
    const v = c.get("validatedInput") as CampaignInput, now = Date.now(), id = ulid();
    await c.env.DB.prepare("INSERT INTO advertising_campaigns(id,owner_id,name,objective,budget_minor,starts_at,ends_at,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'draft',?,?)")
      .bind(id, c.get("auth").userId, v.name, v.objective, v.budgetMinor, v.startsAt, v.endsAt, now, now).run();
    return c.json({ id, status: "draft" }, 201);
  });
  app.get(base + "/campaigns/me", auth, advertiser, async c => {
    await activeUser(c);
    const result = await c.env.DB.prepare("SELECT id,name,objective,budget_minor,starts_at,ends_at,status,review_note,created_at,updated_at FROM advertising_campaigns WHERE owner_id=? ORDER BY created_at DESC LIMIT 100")
      .bind(c.get("auth").userId).all();
    return c.json({ campaigns: result.results });
  });
  app.post(base + "/campaigns/:id/creatives", auth, advertiser, validateInput(advertisingCreativeInputSchema), async c => {
    await activeUser(c);
    const campaignId = idParam(c), campaign = await ownedCampaign(c, campaignId);
    if (campaign.status !== "draft" && campaign.status !== "rejected") throw new ConflictError("Creatives can only be changed while the campaign is a draft or rejected");
    const v = c.get("validatedInput") as CreativeInput, id = ulid(), now = Date.now();
    await c.env.DB.prepare("INSERT INTO advertising_creatives(id,campaign_id,owner_id,title,asset_id,destination_url,status,created_at,updated_at) VALUES(?,?,?,?,?,?,'draft',?,?)")
      .bind(id, campaignId, c.get("auth").userId, v.title, v.assetId, v.destinationUrl, now, now).run();
    return c.json({ id, status: "draft" }, 201);
  });
  app.get(base + "/campaigns/:id/creatives", auth, advertiser, async c => {
    await activeUser(c); const campaignId = idParam(c); await ownedCampaign(c, campaignId);
    const result = await c.env.DB.prepare("SELECT id,title,asset_id,destination_url,status,review_note,created_at FROM advertising_creatives WHERE campaign_id=? ORDER BY created_at DESC").bind(campaignId).all();
    return c.json({ creatives: result.results });
  });
  app.post(base + "/campaigns/:id/submit", auth, advertiser, async c => {
    await activeUser(c); const campaignId = idParam(c), campaign = await ownedCampaign(c, campaignId);
    if (campaign.status !== "draft" && campaign.status !== "rejected") throw new ConflictError("Campaign is not eligible for review");
    const count = await c.env.DB.prepare("SELECT COUNT(*) AS total FROM advertising_creatives WHERE campaign_id=?").bind(campaignId).first<{total:number}>();
    if (!count || count.total < 1) throw new BadRequestError("At least one creative is required");
    const now = Date.now();
    await new AdvertisingService(c.env.DB).submitCampaign(campaignId, c.get("auth").userId, now);
    return c.json({ id: campaignId, status: "pending_review" });
  });
  app.get(base + "/admin/pending", auth, admin, moderate, async c => {
    const rows = await c.env.DB.prepare("SELECT c.id,c.owner_id,c.name,c.objective,c.budget_minor,c.starts_at,c.ends_at,c.created_at,(SELECT COUNT(*) FROM advertising_creatives x WHERE x.campaign_id=c.id) AS creative_count FROM advertising_campaigns c WHERE c.status='pending_review' ORDER BY c.created_at ASC LIMIT 100").all();
    return c.json({ campaigns: rows.results });
  });
  app.patch(base + "/admin/campaigns/:id/review", auth, admin, moderate, validateInput(advertisingReviewInputSchema), async c => {
    const id = idParam(c), v = c.get("validatedInput") as z.infer<typeof advertisingReviewInputSchema>, now = Date.now(), adminId = c.get("auth").userId;
    const current = await c.env.DB.prepare("SELECT status FROM advertising_campaigns WHERE id=?").bind(id).first<{status:string}>();
    if (!current) throw new NotFoundError("Campaign not found");
    if (current.status !== "pending_review") throw new ConflictError("Campaign is not pending review");
    const status = v.decision === "approve" ? "approved" : "rejected";
    const result = await c.env.DB.prepare("UPDATE advertising_campaigns SET status=?,review_note=?,reviewed_by=?,reviewed_at=?,updated_at=? WHERE id=? AND status='pending_review'")
      .bind(status, v.note ?? null, adminId, now, now, id).run();
    if (result.meta.changes !== 1) throw new ConflictError("Campaign was reviewed concurrently");
    await c.env.DB.prepare("UPDATE advertising_creatives SET status=?,review_note=?,reviewed_by=?,reviewed_at=?,updated_at=? WHERE campaign_id=? AND status='pending_review'")
      .bind(status, v.note ?? null, adminId, now, now, id).run();
    return c.json({ id, status });
  });
  app.get(base + "/inventory", async c => {
    const now = Date.now();
    const rows = await c.env.DB.prepare("SELECT c.id AS campaign_id,x.id AS creative_id,x.title,x.asset_id,x.destination_url FROM advertising_campaigns c JOIN advertising_creatives x ON x.campaign_id=c.id WHERE c.status='approved' AND x.status='approved' AND c.starts_at<=? AND c.ends_at>? ORDER BY c.created_at DESC LIMIT 20")
      .bind(now, now).all();
    return c.json({ items: rows.results, generatedAt: now, contractVersion: 1 });
  });
  app.post(base + "/events", validateInput(advertisingEventInputSchema), async c => {
    const v = c.get("validatedInput") as z.infer<typeof advertisingEventInputSchema>, now = Date.now(), id = ulid();
    const eligible = await c.env.DB.prepare("SELECT c.id FROM advertising_campaigns c JOIN advertising_creatives x ON x.campaign_id=c.id WHERE x.id=? AND c.status='approved' AND x.status='approved' AND c.starts_at<=? AND c.ends_at>?")
      .bind(v.creativeId, now, now).first<{id:string}>();
    if (!eligible) throw new NotFoundError("Active approved creative not found");
    await c.env.DB.prepare("INSERT INTO advertising_events(id,campaign_id,creative_id,event_type,surface,occurred_at) VALUES(?,?,?,?,?,?)")
      .bind(id, eligible.id, v.creativeId, v.event, v.surface, now).run();
    return c.json({ recorded: true }, 201);
  });
  app.get(base + "/campaigns/:id/report", auth, advertiser, async c => {
    await activeUser(c); const id = idParam(c); await ownedCampaign(c,id);
    const rows = await c.env.DB.prepare("SELECT event_type,surface,COUNT(*) AS total FROM advertising_events WHERE campaign_id=? GROUP BY event_type,surface").bind(id).all();
    return c.json({ campaignId:id, events:rows.results });
  });
}
