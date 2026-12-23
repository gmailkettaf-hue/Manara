import {Hono,type Context} from "hono";
import {BadRequestError,ConflictError,ForbiddenError,NotFoundError,ValidationError} from "@amal/errors";
import {emptyInputSchema,reelCommentSchema,reelDraftSchema,reelReportSchema,reelsFeedQuerySchema,reelReviewSchema,reelReportReviewSchema,type ReelCommentInput,type ReelDraftInput,type ReelReportInput,type ReelReviewInput,type ReelReportReviewInput,type ReelsFeedQuery} from "@amal/schemas";
import {validateInput} from "../../http";
import type {AppEnv} from "../../types";
import {accountsAuth,getAccountById} from "../accounts";
import {getArtisanProfile} from "../artisans";
import {ReelsService} from "./services/reels.service";
import type {ReelPublisherType} from "./repositories/reels.repository";
const service=(c:Context<AppEnv>)=>new ReelsService(c.env.DB);
function reelId(c:Context<AppEnv>){const id=c.req.param("id")??"";if(!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id))throw new ValidationError([{field:"id",code:"invalid_format"}]);return id;}
async function activeAccount(c:Context<AppEnv>,role?:"artisan"|"admin"){
 const a=await getAccountById(c.env.DB,c.get("auth").userId);
 if(!a||a.user.status!=="active")throw new ForbiddenError("Active account required");
 if(role&&!a.roles.includes(role)&&!(role==="admin"&&a.roles.includes("super_admin")))throw new ForbiddenError("Current account role is not allowed");
 return a;
}
async function ensureOwner(c:Context<AppEnv>,id:string){
 const r=await service(c).getById(id);if(!r)throw new NotFoundError("Reel not found");
 if(r.publisher_type!=="artisan"||r.publisher_id!==c.get("auth").userId)throw new ForbiddenError("Only the publisher can manage this Reel");
 return r;
}
export function registerReelsRoutes(app:Hono<AppEnv>){
 const auth=accountsAuth.requireAuth(),artisan=accountsAuth.requireRole(["artisan"]),admin=accountsAuth.requireRole(["admin","super_admin"]),moderate=accountsAuth.requirePermission("admin:moderation:manage");
 app.get("/api/v1/reels/feed",validateInput(reelsFeedQuerySchema,"query"),async c=>{
  const q=c.get("validatedInput") as ReelsFeedQuery,parts=q.cursor?.split(":");
  const rows=await service(c).getFeed(parts?{publishedAt:Number(parts[0]),id:parts[1]}:undefined,q.limit+1);
  const more=rows.length>q.limit,items=more?rows.slice(0,q.limit):rows,last=items[items.length-1] as Record<string,unknown>|undefined;
  return c.json({items,nextCursor:more&&last?String(last.published_at)+":"+String(last.reel_id):null});
 });
 app.get("/api/v1/reels/:id",validateInput(emptyInputSchema,"none"),async c=>{const r=await service(c).getPublic(reelId(c));if(!r)throw new NotFoundError("Reel not found");return c.json({reel:r});});
 app.get("/api/v1/reels/:id/comments",validateInput(emptyInputSchema,"none"),async c=>{const id=reelId(c);if(!await service(c).getPublic(id))throw new NotFoundError("Reel not found");return c.json({comments:await service(c).listComments(id)});});
 app.post("/api/v1/reels/drafts",auth,artisan,validateInput(reelDraftSchema),async c=>{
  const a=await activeAccount(c,"artisan");if(!await getArtisanProfile(c.env.DB,a.user.id))throw new ForbiddenError("Artisan profile is required");
  const v=c.get("validatedInput") as ReelDraftInput;
  return c.json(await service(c).createDraft({publisherType:"artisan",publisherId:a.user.id,createdBy:a.user.id,mediaAssetId:v.mediaAssetId,caption:v.caption,isFree:true}),201);
 });
 app.get("/api/v1/reels/me/library",auth,artisan,validateInput(emptyInputSchema,"none"),async c=>{const a=await activeAccount(c,"artisan");return c.json({items:await service(c).listOwnerLibrary("artisan",a.user.id)});});
 app.delete("/api/v1/reels/:id",auth,artisan,validateInput(emptyInputSchema,"none"),async c=>{await activeAccount(c,"artisan");const id=reelId(c),r=await ensureOwner(c,id);await service(c).transitionPublication(id,r.publication_state,"deleted");return c.body(null,204);});
 app.post("/api/v1/reels/:id/like",auth,validateInput(emptyInputSchema,"none"),async c=>{await activeAccount(c);const id=reelId(c);if(!await service(c).getPublic(id))throw new NotFoundError("Reel not found");return c.json({liked:await service(c).like(id,c.get("auth").userId)});});
 app.delete("/api/v1/reels/:id/like",auth,validateInput(emptyInputSchema,"none"),async c=>{await activeAccount(c);return c.json({liked:false,changed:await service(c).unlike(reelId(c),c.get("auth").userId)});});
 app.post("/api/v1/reels/:id/view",auth,validateInput(emptyInputSchema,"none"),async c=>{await activeAccount(c);const id=reelId(c);if(!await service(c).getPublic(id))throw new NotFoundError("Reel not found");return c.json({recorded:await service(c).recordView(id,c.get("auth").userId)});});
 app.post("/api/v1/reels/:id/comments",auth,validateInput(reelCommentSchema),async c=>{
  await activeAccount(c);const id=reelId(c),v=c.get("validatedInput") as ReelCommentInput;
  try{return c.json({id:await service(c).addComment(id,c.get("auth").userId,v.body)},201);}catch(e){if(e instanceof Error&&e.message==="REEL_NOT_PUBLIC")throw new NotFoundError("Reel not found");throw e;}
 });
 app.post("/api/v1/reels/:id/report",auth,validateInput(reelReportSchema),async c=>{
  await activeAccount(c);const id=reelId(c);if(!await service(c).getPublic(id))throw new NotFoundError("Reel not found");
  const v=c.get("validatedInput") as ReelReportInput;
  try{return c.json({id:await service(c).report(id,c.get("auth").userId,v.reason,v.details),status:"pending"},201);}catch(e){if(e instanceof Error&&/UNIQUE constraint failed/.test(e.message))throw new ConflictError("You have already reported this Reel");throw e;}
 });
 app.post("/api/v1/reels/follow/:type/:publisherId",auth,validateInput(emptyInputSchema,"none"),async c=>{
  await activeAccount(c);const type=c.req.param("type") as ReelPublisherType,id=c.req.param("publisherId")??"";
  if(!["artisan","admin"].includes(type)||!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id))throw new BadRequestError("Invalid publisher");
  if(type==="artisan"&&!await getArtisanProfile(c.env.DB,id))throw new NotFoundError("Publisher not found");
  return c.json({following:await service(c).follow(c.get("auth").userId,type,id)});
 });
 app.delete("/api/v1/reels/follow/:type/:publisherId",auth,validateInput(emptyInputSchema,"none"),async c=>{
  await activeAccount(c);const type=c.req.param("type") as ReelPublisherType,id=c.req.param("publisherId")??"";
  if(!["artisan","admin"].includes(type)||!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id))throw new BadRequestError("Invalid publisher");
  return c.json({following:false,changed:await service(c).unfollow(c.get("auth").userId,type,id)});
 });
 app.get("/api/v1/admin/reels/pending",auth,admin,moderate,validateInput(emptyInputSchema,"none"),async c=>{
  await activeAccount(c,"admin");return c.json({items:await service(c).listPendingReview()});
 });
 app.patch("/api/v1/admin/reels/:id/review",auth,admin,moderate,validateInput(reelReviewSchema),async c=>{
  await activeAccount(c,"admin");const id=reelId(c),r=await service(c).getById(id);if(!r||r.publication_state!=="pending_review")throw new NotFoundError("Pending Reel not found");
  const v=c.get("validatedInput") as ReelReviewInput;await service(c).transitionPublication(id,"pending_review",v.decision==="approve"?"published":"rejected");
  return c.json({id,state:v.decision==="approve"?"published":"rejected"});
 });
 app.get("/api/v1/admin/reels/reports",auth,admin,moderate,validateInput(emptyInputSchema,"none"),async c=>{
  await activeAccount(c,"admin");return c.json({items:await service(c).listOpenReports()});
 });
 app.patch("/api/v1/admin/reels/reports/:id/review",auth,admin,moderate,validateInput(reelReportReviewSchema),async c=>{
  const a=await activeAccount(c,"admin"),id=reelId(c),v=c.get("validatedInput") as ReelReportReviewInput;
  if(!await service(c).reviewReport(id,a.user.id,v.status,v.note))throw new ConflictError("Report is missing, already closed, or was updated concurrently");
  return c.json({id,status:v.status});
 });
 app.get("/api/v1/admin/reels/moderation-audit",auth,admin,moderate,validateInput(emptyInputSchema,"none"),async c=>{
  await activeAccount(c,"admin");return c.json({items:await service(c).listModerationAudit()});
 });
}
