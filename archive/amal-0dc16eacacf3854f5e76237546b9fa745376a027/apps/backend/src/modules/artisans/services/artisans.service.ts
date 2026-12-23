import { NotFoundError } from "@amal/errors";
import type { ArtisanOfferingCreateInput, ArtisanProfileUpdateInput } from "../schema";
import { ArtisansRepository, type ArtisanProfileRow, type ArtisanOfferingRow } from "../repositories/artisans.repository";
const profileView=(r:ArtisanProfileRow)=>({userId:r.user_id,displayName:r.display_name,bio:r.bio,commune:r.commune,latitude:r.latitude,longitude:r.longitude,yearsExperience:r.years_experience,isAvailable:Boolean(r.is_available),createdAt:r.created_at,updatedAt:r.updated_at});
const offeringView=(r:ArtisanOfferingRow)=>({id:r.id,categoryId:r.category_id,itemId:r.item_id,title:r.title,description:r.description,priceMin:r.price_min,priceMax:r.price_max,priceType:r.price_type,isActive:Boolean(r.is_active),createdAt:r.created_at,updatedAt:r.updated_at});
export class ArtisansService {
 private readonly repo:ArtisansRepository;
 constructor(db:D1Database){this.repo=new ArtisansRepository(db);}
 async getProfile(userId:string){const r=await this.repo.getProfile(userId);if(!r) throw new NotFoundError("Artisan profile not found");return profileView(r);}
 async updateProfile(userId:string,input:ArtisanProfileUpdateInput){if(!await this.repo.updateProfile(userId,input)) throw new NotFoundError("Artisan profile not found");return this.getProfile(userId);}
 async listOfferings(userId:string){return (await this.repo.listOfferings(userId)).map(offeringView);}
 async createOffering(userId:string,input:ArtisanOfferingCreateInput){return {id:await this.repo.createOffering(userId,input)};}
 async deactivateOffering(userId:string,id:string){if(!await this.repo.deactivateOffering(userId,id)) throw new NotFoundError("Active artisan offering not found");}
}