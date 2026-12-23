import { ArtisansRepository } from "./repositories/artisans.repository";
export { registerArtisanRoutes } from "./artisans.routes";
export { ArtisansService } from "./services/artisans.service";
export async function getArtisanProfile(db:D1Database,userId:string){return new ArtisansRepository(db).getProfile(userId);}
export async function listArtisanOfferings(db:D1Database,userId:string){return new ArtisansRepository(db).listOfferings(userId);}
export async function getArtisanPublicIdentity(db:D1Database,userId:string){const p=await new ArtisansRepository(db).getProfile(userId);return p?{displayName:p.display_name,commune:p.commune}:null;}
