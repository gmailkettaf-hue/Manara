import { ulid } from "ulid";

export type ReelPublisherType = "artisan" | "admin";
export type ReelPublicationState = "draft" | "processing" | "pending_review" | "published" | "rejected" | "deleted";
export type ReelDistributionState = "active" | "paused" | "expired" | "suspended";
export interface ReelRow {
  id:string; publisher_type:ReelPublisherType; publisher_id:string; created_by:string; media_asset_id:string;
  caption:string|null; publication_state:ReelPublicationState; distribution_state:ReelDistributionState;
  is_free:number; is_active:number; distribution_started_at:number|null; distribution_ends_at:number|null;
  published_at:number|null; deleted_at:number|null; created_at:number; updated_at:number;
  like_count:number; view_count:number; comment_count:number;
}
export interface CreateReelRecord {
  publisherType:ReelPublisherType; publisherId:string; createdBy:string; mediaAssetId:string;
  caption?:string|null; isFree:boolean;
}
export class ReelsRepository {
  constructor(private readonly db:D1Database) {}
  async createDraft(input:CreateReelRecord,now=Date.now()):Promise<string>{
    const id=ulid();
    await this.db.prepare(`INSERT INTO reels(id,publisher_type,publisher_id,created_by,media_asset_id,caption,publication_state,distribution_state,is_free,is_active,created_at,updated_at)
      VALUES(?,?,?,?,?,?,'draft','paused',?,0,?,?)`).bind(id,input.publisherType,input.publisherId,input.createdBy,input.mediaAssetId,input.caption??null,Number(input.isFree),now,now).run();
    return id;
  }
  getById(id:string):Promise<ReelRow|null>{return this.db.prepare("SELECT * FROM reels WHERE id=? LIMIT 1").bind(id).first<ReelRow>();}
  async listOwnerLibrary(type:ReelPublisherType,publisherId:string):Promise<ReelRow[]>{
    const r=await this.db.prepare("SELECT * FROM reels WHERE publisher_type=? AND publisher_id=? ORDER BY created_at DESC LIMIT 100").bind(type,publisherId).all<ReelRow>();return r.results;
  }
  async getFeed(cursor?:{publishedAt:number;id:string},limit=12){
    const sql=cursor
      ?"SELECT f.*,r.publication_state,r.distribution_state,r.like_count,r.view_count,r.comment_count FROM reels_feed f JOIN reels r ON r.id=f.reel_id WHERE r.publication_state='published' AND r.distribution_state='active' AND r.is_active=1 AND (f.published_at < ? OR (f.published_at = ? AND f.reel_id < ?)) AND (f.distribution_ends_at IS NULL OR f.distribution_ends_at > ?) ORDER BY f.published_at DESC,f.reel_id DESC LIMIT ?"
      :"SELECT f.*,r.publication_state,r.distribution_state,r.like_count,r.view_count,r.comment_count FROM reels_feed f JOIN reels r ON r.id=f.reel_id WHERE r.publication_state='published' AND r.distribution_state='active' AND r.is_active=1 AND (f.distribution_ends_at IS NULL OR f.distribution_ends_at > ?) ORDER BY f.published_at DESC,f.reel_id DESC LIMIT ?";
    const now=Date.now();
    const r=cursor?await this.db.prepare(sql).bind(cursor.publishedAt,cursor.publishedAt,cursor.id,now,limit).all():await this.db.prepare(sql).bind(now,limit).all();
    return r.results as Record<string,unknown>[];
  }
  async getPublic(id:string){
    return this.db.prepare("SELECT f.*,r.like_count,r.view_count,r.comment_count FROM reels_feed f JOIN reels r ON r.id=f.reel_id WHERE f.reel_id=? AND r.publication_state='published' AND r.distribution_state='active' AND r.is_active=1 AND (f.distribution_ends_at IS NULL OR f.distribution_ends_at>?)").bind(id,Date.now()).first<Record<string,unknown>>();
  }
  async transitionPublication(id:string,current:ReelPublicationState,next:ReelPublicationState,freeActiveLimit:number,now=Date.now()):Promise<boolean>{
    const deleted=next==="deleted";
    const statements=[
      this.db.prepare(`UPDATE reels SET publication_state=?,is_active=CASE WHEN ?='published' THEN 1 WHEN ?=1 THEN 0 ELSE is_active END,
        deleted_at=CASE WHEN ?=1 THEN ? ELSE deleted_at END,published_at=CASE WHEN ?='published' THEN ? ELSE published_at END,
        distribution_state=CASE WHEN ?='published' THEN 'active' ELSE distribution_state END,updated_at=?
        WHERE id=? AND publication_state=? AND (?!='published' OR publisher_type!='artisan' OR is_free=0 OR
        (SELECT COUNT(*) FROM reels active WHERE active.publisher_type='artisan' AND active.publisher_id=reels.publisher_id AND active.is_free=1 AND active.is_active=1 AND active.distribution_state='active' AND (active.distribution_ends_at IS NULL OR active.distribution_ends_at>?) ) < ?)`)
        .bind(next,next,Number(deleted),Number(deleted),now,next,now,next,now,id,current,next,now,freeActiveLimit),
      this.db.prepare(`INSERT OR REPLACE INTO reels_feed(reel_id,publisher_type,publisher_id,media_asset_id,caption,published_at,distribution_ends_at,created_at)
        SELECT id,publisher_type,publisher_id,media_asset_id,caption,COALESCE(published_at,?),distribution_ends_at,created_at
        FROM reels WHERE id=? AND ?='published' AND publication_state='published'`).bind(now,id,next),
      this.db.prepare("DELETE FROM reels_feed WHERE reel_id=? AND ?='deleted'").bind(id,next),
    ];
    const r=await this.db.batch(statements);return r[0].meta.changes===1;
  }
  async updateDistribution(id:string,state:ReelDistributionState,startsAt:number|null,endsAt:number|null,now=Date.now()):Promise<boolean>{
    const r=await this.db.batch([
      this.db.prepare("UPDATE reels SET distribution_state=?,distribution_started_at=?,distribution_ends_at=?,updated_at=? WHERE id=? AND publication_state='published' AND is_active=1").bind(state,startsAt,endsAt,now,id),
      this.db.prepare("UPDATE reels_feed SET distribution_ends_at=? WHERE reel_id=?").bind(endsAt,id),
    ]);return r[0].meta.changes===1;
  }
  async like(reelId:string,userId:string,now=Date.now()):Promise<boolean>{
    const r=await this.db.batch([
      this.db.prepare("INSERT OR IGNORE INTO reel_interactions(reel_id,user_id,kind,created_at) SELECT ?,?,'like',? WHERE EXISTS(SELECT 1 FROM reels_feed f JOIN reels r ON r.id=f.reel_id WHERE f.reel_id=? AND r.publication_state='published' AND r.distribution_state='active' AND r.is_active=1)").bind(reelId,userId,now,reelId),
      this.db.prepare("UPDATE reels SET like_count=like_count+1 WHERE id=? AND changes()=1").bind(reelId),
    ]);return r[0].meta.changes===1;
  }
  async unlike(reelId:string,userId:string):Promise<boolean>{
    const r=await this.db.batch([
      this.db.prepare("DELETE FROM reel_interactions WHERE reel_id=? AND user_id=? AND kind='like'").bind(reelId,userId),
      this.db.prepare("UPDATE reels SET like_count=MAX(0,like_count-1) WHERE id=? AND changes()=1").bind(reelId),
    ]);return r[0].meta.changes===1;
  }
  async recordView(reelId:string,userId:string,now=Date.now()):Promise<boolean>{
    const r=await this.db.batch([
      this.db.prepare("INSERT OR IGNORE INTO reel_interactions(reel_id,user_id,kind,created_at) SELECT ?,?,'view',? WHERE EXISTS(SELECT 1 FROM reels_feed WHERE reel_id=?)").bind(reelId,userId,now,reelId),
      this.db.prepare("UPDATE reels SET view_count=view_count+1 WHERE id=? AND changes()=1").bind(reelId),
    ]);return r[0].meta.changes===1;
  }
  async addComment(reelId:string,userId:string,body:string,now=Date.now()):Promise<string>{
    const id=ulid();const r=await this.db.batch([
      this.db.prepare("INSERT INTO reel_comments(id,reel_id,user_id,body,created_at,updated_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM reels_feed WHERE reel_id=?)").bind(id,reelId,userId,body,now,now,reelId),
      this.db.prepare("UPDATE reels SET comment_count=comment_count+1 WHERE id=? AND changes()=1").bind(reelId),
    ]);if(r[0].meta.changes!==1)throw new Error("REEL_NOT_PUBLIC");return id;
  }
  async listComments(reelId:string,limit=30){
    const r=await this.db.prepare("SELECT c.id,c.user_id,c.body,c.created_at FROM reel_comments c WHERE c.reel_id=? AND c.status='visible' ORDER BY c.created_at DESC LIMIT ?").bind(reelId,limit).all();return r.results;
  }
  async report(reelId:string,userId:string,reason:string,details?:string,now=Date.now()):Promise<string>{
    const id=ulid();await this.db.prepare("INSERT INTO reel_reports(id,reel_id,reporter_id,reason,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?)").bind(id,reelId,userId,reason,details??null,now,now).run();return id;
  }
  async listPendingReview(limit=100){
    const r=await this.db.prepare("SELECT id,publisher_type,publisher_id,caption,media_asset_id,created_at FROM reels WHERE publication_state='pending_review' ORDER BY created_at ASC LIMIT ?").bind(limit).all();
    return r.results;
  }
  async listOpenReports(limit=100){
    const r=await this.db.prepare("SELECT rr.id,rr.reel_id,rr.reporter_id,rr.reason,rr.details,rr.status,rr.created_at,rr.updated_at,r.publisher_type,r.publisher_id,r.caption FROM reel_reports rr JOIN reels r ON r.id=rr.reel_id WHERE rr.status IN ('pending','reviewing') ORDER BY rr.created_at ASC LIMIT ?").bind(limit).all();
    return r.results;
  }
  async reviewReport(id:string,actorId:string,status:"reviewing"|"resolved"|"dismissed",note?:string,now=Date.now()):Promise<boolean>{
    const current=await this.db.prepare("SELECT status FROM reel_reports WHERE id=? LIMIT 1").bind(id).first<{status:"pending"|"reviewing"|"resolved"|"dismissed"}>();
    if(!current||(current.status!=="pending"&&current.status!=="reviewing"))return false;
    const r=await this.db.batch([
      this.db.prepare("UPDATE reel_reports SET status=?,updated_at=? WHERE id=? AND status=?").bind(status,now,id,current.status),
      this.db.prepare("INSERT INTO reel_moderation_audit(id,report_id,reel_id,actor_id,from_status,to_status,note,created_at) SELECT ?,rr.id,rr.reel_id,?,?,?,?,? FROM reel_reports rr WHERE rr.id=? AND changes()=1").bind(ulid(),actorId,current.status,status,note??null,now,id),
    ]);
    return r[0].meta.changes===1;
  }
  async listModerationAudit(limit=100){
    const r=await this.db.prepare("SELECT id,report_id,reel_id,actor_id,from_status,to_status,note,created_at FROM reel_moderation_audit ORDER BY created_at DESC LIMIT ?").bind(limit).all();
    return r.results;
  }
  async follow(userId:string,type:ReelPublisherType,publisherId:string,now=Date.now()):Promise<boolean>{
    const r=await this.db.prepare("INSERT OR IGNORE INTO reel_follows(follower_id,publisher_type,publisher_id,created_at) VALUES(?,?,?,?)").bind(userId,type,publisherId,now).run();return r.meta.changes===1;
  }
  async unfollow(userId:string,type:ReelPublisherType,publisherId:string):Promise<boolean>{
    const r=await this.db.prepare("DELETE FROM reel_follows WHERE follower_id=? AND publisher_type=? AND publisher_id=?").bind(userId,type,publisherId).run();return r.meta.changes===1;
  }
}
