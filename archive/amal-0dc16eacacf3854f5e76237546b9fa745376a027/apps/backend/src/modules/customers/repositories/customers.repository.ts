import { ulid } from "ulid";
import { publishOutbox, publishOutboxIfChanged } from "@amal/events";
import type { CustomerAddressCreateInput, CustomerAddressUpdateInput, CustomerProfileUpdateInput } from "../schema";

export interface CustomerProfileRow { user_id: string; preferred_language: "ar" | "fr"; bio: string | null; created_at: number; updated_at: number; }
export interface CustomerAddressRow { id: string; customer_id: string; label: string; commune: string; address_line: string; latitude: number | null; longitude: number | null; is_default: number; created_at: number; updated_at: number; }

export class CustomersRepository {
  constructor(private readonly db: D1Database) {}

  async getProfile(userId: string): Promise<CustomerProfileRow> {
    const now = Date.now();
    await this.db.prepare("INSERT OR IGNORE INTO customer_profiles (user_id, preferred_language, created_at, updated_at) VALUES (?, 'ar', ?, ?)").bind(userId, now, now).run();
    return (await this.db.prepare("SELECT user_id, preferred_language, bio, created_at, updated_at FROM customer_profiles WHERE user_id = ?").bind(userId).first<CustomerProfileRow>())!;
  }

  async updateProfile(userId: string, input: CustomerProfileUpdateInput): Promise<void> {
    const now = Date.now();
    const current = await this.getProfile(userId);
    const language = input.preferredLanguage ?? current.preferred_language;
    const bio = input.bio === undefined ? current.bio : input.bio;
    await this.db.batch([
      this.db.prepare("UPDATE customer_profiles SET preferred_language = ?, bio = ?, updated_at = ? WHERE user_id = ?").bind(language, bio, now, userId),
      ...publishOutbox(this.db, { id: ulid(), aggregateId: userId, aggregateType: "Customer", eventType: "Customers.ProfileUpdated", schemaVersion: 1, partitionKey: userId, payload: { userId, preferredLanguage: language }, createdAt: now }),
    ]);
  }

  listAddresses(userId: string): Promise<D1Result<CustomerAddressRow>> {
    return this.db.prepare("SELECT id, customer_id, label, commune, address_line, latitude, longitude, is_default, created_at, updated_at FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, created_at DESC").bind(userId).all<CustomerAddressRow>();
  }

  getAddress(userId: string, id: string): Promise<CustomerAddressRow | null> {
    return this.db.prepare("SELECT id, customer_id, label, commune, address_line, latitude, longitude, is_default, created_at, updated_at FROM customer_addresses WHERE customer_id = ? AND id = ? LIMIT 1").bind(userId, id).first<CustomerAddressRow>();
  }

  async createAddress(userId: string, input: CustomerAddressCreateInput): Promise<string> {
    const id = ulid(), now = Date.now();
    const count = await this.db.prepare("SELECT COUNT(*) AS total FROM customer_addresses WHERE customer_id = ?").bind(userId).first<{ total: number }>();
    const makeDefault = input.isDefault || (count?.total ?? 0) === 0;
    const statements: D1PreparedStatement[] = [];
    if (makeDefault) statements.push(this.db.prepare("UPDATE customer_addresses SET is_default = 0, updated_at = ? WHERE customer_id = ?").bind(now, userId));
    statements.push(this.db.prepare("INSERT INTO customer_addresses (id, customer_id, label, commune, address_line, latitude, longitude, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, userId, input.label, input.commune, input.addressLine, input.latitude ?? null, input.longitude ?? null, makeDefault ? 1 : 0, now, now));
    statements.push(...publishOutbox(this.db, { id: ulid(), aggregateId: userId, aggregateType: "CustomerAddress", eventType: "Customers.AddressCreated", schemaVersion: 1, partitionKey: userId, payload: { addressId: id, userId }, createdAt: now }));
    await this.db.batch(statements);
    return id;
  }

  async updateAddress(userId: string, id: string, input: CustomerAddressUpdateInput): Promise<boolean> {
    const current = await this.getAddress(userId, id);
    if (!current) return false;
    const now = Date.now();
    const values = {
      label: input.label ?? current.label, commune: input.commune ?? current.commune,
      addressLine: input.addressLine ?? current.address_line,
      latitude: input.latitude === undefined ? current.latitude : input.latitude,
      longitude: input.longitude === undefined ? current.longitude : input.longitude,
      isDefault: input.isDefault ?? Boolean(current.is_default),
    };
    const statements: D1PreparedStatement[] = [];
    if (values.isDefault) statements.push(this.db.prepare("UPDATE customer_addresses SET is_default = 0, updated_at = ? WHERE customer_id = ? AND id != ?").bind(now, userId, id));
    statements.push(this.db.prepare("UPDATE customer_addresses SET label = ?, commune = ?, address_line = ?, latitude = ?, longitude = ?, is_default = ?, updated_at = ? WHERE customer_id = ? AND id = ?").bind(values.label, values.commune, values.addressLine, values.latitude, values.longitude, values.isDefault ? 1 : 0, now, userId, id));
    statements.push(...publishOutbox(this.db, { id: ulid(), aggregateId: userId, aggregateType: "CustomerAddress", eventType: "Customers.AddressUpdated", schemaVersion: 1, partitionKey: userId, payload: { addressId: id, userId }, createdAt: now }));
    await this.db.batch(statements);
    return true;
  }

  async deleteAddress(userId: string, id: string): Promise<boolean> {
    const results = await this.db.batch([
      this.db.prepare("DELETE FROM customer_addresses WHERE customer_id = ? AND id = ?").bind(userId, id),
      ...publishOutboxIfChanged(this.db, { id: ulid(), aggregateId: userId, aggregateType: "CustomerAddress", eventType: "Customers.AddressDeleted", schemaVersion: 1, partitionKey: userId, payload: { addressId: id, userId }, createdAt: Date.now() }),
      this.db.prepare(`UPDATE customer_addresses SET is_default = 1, updated_at = ?
        WHERE id = (SELECT id FROM customer_addresses WHERE customer_id = ? ORDER BY created_at DESC LIMIT 1)
          AND changes() = 1
          AND NOT EXISTS (SELECT 1 FROM customer_addresses WHERE customer_id = ? AND is_default = 1)`).bind(Date.now(), userId, userId),
    ]);
    return results[0].meta.changes === 1;
  }
}
