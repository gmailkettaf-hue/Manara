import { executeServiceBatch } from "./services/transaction.service";
import { Hono } from "hono";
import { ulid } from "ulid";
import { publishOutbox } from "@amal/events";
import { emptyInputSchema, serviceStatusSchema } from "@amal/schemas";
import { validateInput } from "../../http";
import { accountsAuth } from "../accounts";
import type { AppEnv } from "../../types";

export function registerServiceRoutes(app: Hono<AppEnv>) {
  const base = "/api/v1/services";
  const auth = accountsAuth.requireAuth();
  const role = accountsAuth.requireRole(["customer", "artisan"]);
  const permission = accountsAuth.requirePermission("accounts:read:self");
  app.get(base + "/me", auth, role, permission, validateInput(emptyInputSchema, "none"), async c => {
    const userId = c.get("auth").userId ?? "";
    const rows = await c.env.DB.prepare("SELECT * FROM service_orders WHERE customer_id=? OR artisan_id=? ORDER BY created_at DESC LIMIT 100").bind(userId, userId).all();
    return c.json({ services: rows.results });
  });
  app.patch(base + "/:id/status", auth, role, permission, validateInput(serviceStatusSchema), async c => {
    const userId = c.get("auth").userId ?? "";
    const id = c.req.param("id") ?? "";
    const service = await c.env.DB.prepare("SELECT id,customer_id,artisan_id FROM service_orders WHERE id=? AND (customer_id=? OR artisan_id=?)").bind(id, userId, userId).first<{ id: string; customer_id: string; artisan_id: string }>();
    if (!service) return c.json({ status: 404, title: "Service not found" }, 404);
    const status = (c.get("validatedInput") as { status: string }).status;
    if ((status === "in_progress" && service.artisan_id !== userId) || (status === "completed" && service.customer_id !== userId)) return c.json({ status: 403, title: "Forbidden" }, 403);
    const now = Date.now();
    await executeServiceBatch(c.env.DB,[
      c.env.DB.prepare("UPDATE service_orders SET status=?,updated_at=?,started_at=CASE WHEN ?='in_progress' THEN ? ELSE started_at END,completed_at=CASE WHEN ?='completed' THEN ? ELSE completed_at END WHERE id=?").bind(status, now, status, now, status, now, id),
      ...publishOutbox(c.env.DB, { id: ulid(), aggregateId: id, aggregateType: "ServiceOrder", eventType: "Services.StatusChanged", schemaVersion: 1, partitionKey: id, payload: { serviceId: id, status, recipientId: service.artisan_id === userId ? service.customer_id : service.artisan_id }, createdAt: now }),
    ]);
    return c.body(null, 204);
  });
}
