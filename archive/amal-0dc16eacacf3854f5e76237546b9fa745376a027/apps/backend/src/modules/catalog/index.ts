import { CatalogRepository } from "./repositories/catalog.repository";

export { registerCatalogRoutes } from "./catalog.routes";
export { CatalogService, runCatalogSearchMaintenance } from "./services/catalog.service";

export async function getCategoryById(db: D1Database, id: string) {
  return new CatalogRepository(db).getCategoryById(id);
}

export async function searchCatalog(db: D1Database, query: string, limit = 20) {
  return new CatalogRepository(db).search(query, limit);
}
