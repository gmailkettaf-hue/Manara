import { NotFoundError } from "@amal/errors";
import type { CustomerAddressCreateInput, CustomerAddressUpdateInput, CustomerProfileUpdateInput } from "../schema";
import { CustomersRepository, type CustomerAddressRow, type CustomerProfileRow } from "../repositories/customers.repository";

function profileView(row: CustomerProfileRow) {
  return { userId: row.user_id, preferredLanguage: row.preferred_language, bio: row.bio, createdAt: row.created_at, updatedAt: row.updated_at };
}
function addressView(row: CustomerAddressRow) {
  return { id: row.id, label: row.label, commune: row.commune, addressLine: row.address_line, latitude: row.latitude, longitude: row.longitude, isDefault: Boolean(row.is_default), createdAt: row.created_at, updatedAt: row.updated_at };
}

export class CustomersService {
  private readonly repository: CustomersRepository;
  constructor(db: D1Database) { this.repository = new CustomersRepository(db); }
  async getProfile(userId: string) { return profileView(await this.repository.getProfile(userId)); }
  async updateProfile(userId: string, input: CustomerProfileUpdateInput) {
    await this.repository.updateProfile(userId, input);
    return this.getProfile(userId);
  }
  async listAddresses(userId: string) {
    const result = await this.repository.listAddresses(userId);
    return result.results.map(addressView);
  }
  async createAddress(userId: string, input: CustomerAddressCreateInput) {
    return { id: await this.repository.createAddress(userId, input) };
  }
  async updateAddress(userId: string, id: string, input: CustomerAddressUpdateInput) {
    if (!await this.repository.updateAddress(userId, id, input)) throw new NotFoundError("Customer address not found");
  }
  async deleteAddress(userId: string, id: string) {
    if (!await this.repository.deleteAddress(userId, id)) throw new NotFoundError("Customer address not found");
  }
}
