import { CustomersRepository } from "./repositories/customers.repository";

export { registerCustomerRoutes } from "./customers.routes";
export { CustomersService } from "./services/customers.service";

export async function getCustomerProfile(db: D1Database, userId: string) {
  return new CustomersRepository(db).getProfile(userId);
}

export async function listCustomerAddresses(db: D1Database, userId: string) {
  return new CustomersRepository(db).listAddresses(userId);
}
