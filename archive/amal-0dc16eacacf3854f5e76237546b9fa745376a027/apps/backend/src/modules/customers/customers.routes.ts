import { Hono, type Context } from "hono";
import { ValidationError } from "@amal/errors";
import { emptyInputSchema } from "@amal/schemas";
import {
  customerAddressCreateSchema, customerAddressUpdateSchema, customerProfileUpdateSchema,
  type CustomerAddressCreateInput, type CustomerAddressUpdateInput, type CustomerProfileUpdateInput,
} from "./schema";
import { validateInput } from "../../http";
import type { AppEnv } from "../../types";
import { accountsAuth } from "../accounts";
import { CustomersService } from "./services/customers.service";

function service(context: Context<AppEnv>) { return new CustomersService(context.env.DB); }
function addressId(context: Context<AppEnv>): string {
  const id = context.req.param("addressId") ?? "";
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) throw new ValidationError([{ field: "addressId", code: "invalid_format" }]);
  return id;
}

export function registerCustomerRoutes(app: Hono<AppEnv>): void {
  const base = "/api/v1/customers/me";
  const auth = accountsAuth.requireAuth();
  const role = accountsAuth.requireRole(["customer"]);
  const permission = accountsAuth.requirePermission("customers:profile:manage");

  app.get(base, auth, role, permission, validateInput(emptyInputSchema, "none"), async context =>
    context.json(await service(context).getProfile(context.get("auth").userId), 200));

  app.patch(base, auth, role, permission, validateInput(customerProfileUpdateSchema), async context =>
    context.json(await service(context).updateProfile(
      context.get("auth").userId,
      context.get("validatedInput") as CustomerProfileUpdateInput,
    ), 200));

  app.get(base + "/addresses", auth, role, permission, validateInput(emptyInputSchema, "none"), async context =>
    context.json({ addresses: await service(context).listAddresses(context.get("auth").userId) }, 200));

  app.post(base + "/addresses", auth, role, permission, validateInput(customerAddressCreateSchema), async context =>
    context.json(await service(context).createAddress(
      context.get("auth").userId,
      context.get("validatedInput") as CustomerAddressCreateInput,
    ), 201));

  app.patch(base + "/addresses/:addressId", auth, role, permission, validateInput(customerAddressUpdateSchema), async context => {
    await service(context).updateAddress(
      context.get("auth").userId, addressId(context),
      context.get("validatedInput") as CustomerAddressUpdateInput,
    );
    return context.body(null, 204);
  });

  app.delete(base + "/addresses/:addressId", auth, role, permission, validateInput(emptyInputSchema, "none"), async context => {
    await service(context).deleteAddress(context.get("auth").userId, addressId(context));
    return context.body(null, 204);
  });
}
