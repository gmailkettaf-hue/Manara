import { ulid } from "ulid";
import { publishOutbox, publishOutboxIfChanged } from "@amal/events";
import type { ArtisanOfferingCreateInput, ArtisanProfileUpdateInput } from "../schema";
export interface ArtisanProfileRow {
 user_id:string; display_name:string; bio:string|null; commune:string; latitude:number|null; longitude:number|null;
 years_experience:number; is_available:number; created_at:number; updated_at:number;
}
export interface ArtisanOfferingRow {
 id:string; artisan_id:string; category_id:string; item_id:string|null; title:string; description:string|null;
 price_min:number|null; price_max:number|null; price_type:"fixed"|"starting_at"|"quote"; is_active:number; created_at:number; updated_at:number;
}
export class ArtisansRepository {
 constructor(private readonly db:D1Database) {}
 async getProfile(userId:string):Promise<ArtisanProfileRow|null> {
  return this.db.prepare("SELECT * FROM artisan_profiles WHERE user_id=?").bind(userId).first<ArtisanProfileRow>();
 }
 async createProfile(userId:string, displayName:string, commune:string):Promise<void> {
  const now=Date.now();
  await this.db.batch([
   this.db.prepare("INSERT OR IGNORE INTO artisan_profiles (user_id,display_name,commune,created_at,updated_at) VALUES (?,?,?,?,?)").bind(userId,displayName,commune,now,now),
  ]);
 }
 async updateProfile(userId:string,input:ArtisanProfileUpdateInput):Promise<boolean> {
  const current=await this.getProfile(userId); if(!current) return false;
  const v={displayName:input.displayName??current.display_name,bio:input.bio===undefined?current.bio:input.bio,
   commune:input.commune??current.commune,latitude:input.latitude===undefined?current.latitude:input.latitude,
   longitude:input.longitude===undefined?current.longitude:input.longitude,yearsExperience:input.yearsExperience??current.years_experience,
   isAvailable:input.isAvailable??Boolean(current.is_available)};
  const now=Date.now();
  const result=await this.db.batch([
   this.db.prepare("UPDATE artisan_profiles SET display_name=?,bio=?,commune=?,latitude=?,longitude=?,years_experience=?,is_available=?,updated_at=? WHERE user_id=?")
    .bind(v.displayName,v.bio,v.commune,v.latitude,v.longitude,v.yearsExperience,Number(v.isAvailable),now,userId),
   ...publishOutbox(this.db,{id:ulid(),aggregateId:userId,aggregateType:"Artisan",eventType:"Artisans.ProfileUpdated",schemaVersion:1,partitionKey:userId,payload:{userId},createdAt:now}),
  ]);
  return result[0].meta.changes===1;
 }
 async listOfferings(userId:string):Promise<ArtisanOfferingRow[]> {
  const r=await this.db.prepare("SELECT * FROM artisan_service_offerings WHERE artisan_id=? ORDER BY created_at DESC LIMIT 100").bind(userId).all<ArtisanOfferingRow>();
  return r.results;
 }
 async createOffering(userId:string,input:ArtisanOfferingCreateInput):Promise<string> {
  const id=ulid(),now=Date.now();
  await this.db.batch([
   this.db.prepare("INSERT INTO artisan_service_offerings (id,artisan_id,category_id,item_id,title,description,price_min,price_max,price_type,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id,userId,input.categoryId,input.itemId??null,input.title,input.description??null,input.priceMin??null,input.priceMax??null,input.priceType,now,now),
   ...publishOutbox(this.db,{id:ulid(),aggregateId:userId,aggregateType:"ArtisanOffering",eventType:"Artisans.OfferingCreated",schemaVersion:1,partitionKey:userId,payload:{offeringId:id,userId},createdAt:now}),
  ]);
  return id;
 }
 async deactivateOffering(userId:string,id:string):Promise<boolean> {
  const now=Date.now();
  const result=await this.db.batch([
   this.db.prepare("UPDATE artisan_service_offerings SET is_active=0,updated_at=? WHERE id=? AND artisan_id=? AND is_active=1").bind(now,id,userId),
   ...publishOutboxIfChanged(this.db,{id:ulid(),aggregateId:userId,aggregateType:"ArtisanOffering",eventType:"Artisans.OfferingDeactivated",schemaVersion:1,partitionKey:userId,payload:{offeringId:id,userId},createdAt:now}),
  ]);
  return result[0].meta.changes===1;
 }
}