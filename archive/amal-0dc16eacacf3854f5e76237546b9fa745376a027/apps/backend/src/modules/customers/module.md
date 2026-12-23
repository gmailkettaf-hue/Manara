# Customers Module

## 1. Purpose and ownership
Owns customer-only profile preferences and saved service addresses. Identity, phone, credentials, sessions and global blocks remain owned by Accounts.

## 2. Owned database tables
- customer_profiles
- customer_addresses

## 3. Public API exports
- registerCustomerRoutes(app)
- getCustomerProfile(db, userId)
- listCustomerAddresses(db, userId)

## 4. Commands and queries
Commands: update profile, create/update/delete saved address, set default address.
Queries: current customer profile and saved addresses.

## 5. Domain events
- Customers.ProfileUpdated
- Customers.AddressCreated
- Customers.AddressUpdated
- Customers.AddressDeleted

Mutations append Outbox records in the same D1 batch as state changes.

## 6. Dependencies and allowed cross-module calls
- Depends on Accounts authentication contract and shared schemas/errors/events.
- No direct SQL against Accounts tables except foreign-key relationships declared in migrations; no direct SQL access from this module to Accounts-owned tables.

## 7. Test plan and Definition of Done
- Validate bilingual preference, optional biography and coordinate pairing.
- D1 integration tests cover profile upsert, address ownership, default-address uniqueness and delete-not-found behavior.
- Endpoint tests cover auth, role/permission and validation errors.
- DoD: migration, schemas, routes, service, repository, tests and architecture checks pass.
