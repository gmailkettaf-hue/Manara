import { ConflictError,NotFoundError } from "@amal/errors";
import { canPublishFreeReel,canTransitionPublicationState,DEFAULT_REELS_PUBLISHING_POLICY,type ReelPublicationState,type ReelsPublishingPolicy } from "./reels-policy.service";
import { ReelsRepository,type CreateReelRecord,type ReelPublisherType } from "../repositories/reels.repository";
export class ReelsService {
  private readonly repository:ReelsRepository;
  constructor(db:D1Database,private readonly policy:Readonly<ReelsPublishingPolicy>=DEFAULT_REELS_PUBLISHING_POLICY){
    canPublishFreeReel(0,policy);this.repository=new ReelsRepository(db);
  }
  async createDraft(input:CreateReelRecord){return {id:await this.repository.createDraft(input)};}
  listOwnerLibrary(type:ReelPublisherType,id:string){return this.repository.listOwnerLibrary(type,id);}
  getById(id:string){return this.repository.getById(id);}
  getFeed(cursor?:{publishedAt:number;id:string},limit=12){return this.repository.getFeed(cursor,limit);}
  getPublic(id:string){return this.repository.getPublic(id);}
  like(id:string,userId:string){return this.repository.like(id,userId);}
  unlike(id:string,userId:string){return this.repository.unlike(id,userId);}
  recordView(id:string,userId:string){return this.repository.recordView(id,userId);}
  addComment(id:string,userId:string,body:string){return this.repository.addComment(id,userId,body);}
  listComments(id:string,limit=30){return this.repository.listComments(id,limit);}
  report(id:string,userId:string,reason:string,details?:string){return this.repository.report(id,userId,reason,details);}
  listPendingReview(limit=100){return this.repository.listPendingReview(limit);}
  listOpenReports(limit=100){return this.repository.listOpenReports(limit);}
  reviewReport(id:string,actorId:string,status:"reviewing"|"resolved"|"dismissed",note?:string){return this.repository.reviewReport(id,actorId,status,note);}
  listModerationAudit(limit=100){return this.repository.listModerationAudit(limit);}
  follow(userId:string,type:ReelPublisherType,publisherId:string){return this.repository.follow(userId,type,publisherId);}
  unfollow(userId:string,type:ReelPublisherType,publisherId:string){return this.repository.unfollow(userId,type,publisherId);}
  async transitionPublication(id:string,current:ReelPublicationState,next:ReelPublicationState){
    if(!canTransitionPublicationState(current,next))throw new ConflictError(`Invalid Reel publication transition: ${current} -> ${next}`);
    if(!await this.repository.transitionPublication(id,current,next,this.policy.freeActiveReelsPerArtisan)){
      if(next==="published")throw new ConflictError("Reel cannot be published: free active limit may have been reached or state changed");
      throw new NotFoundError("Reel not found or publication state changed");
    }
  }
}
