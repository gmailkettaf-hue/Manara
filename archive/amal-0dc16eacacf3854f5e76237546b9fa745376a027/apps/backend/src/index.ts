import { Hono } from "hono";
import { registerAuth } from "@amal/auth";
import { accountsAuth, registerAccountsRoutes, runAccountsMaintenance } from "./modules/accounts";
import { registerCatalogRoutes, runCatalogSearchMaintenance } from "./modules/catalog";
import { registerCustomerRoutes } from "./modules/customers";
import { registerArtisanRoutes } from "./modules/artisans";
import { registerReelsRoutes } from "./modules/reels";
import { registerAdvertisingRoutes } from "./modules/advertising";
import { registerRequestRoutes } from "./modules/requests";
import { registerQuoteRoutes } from "./modules/quotes";
import { registerServiceRoutes } from "./modules/services";
import { registerReviewRoutes } from "./modules/reviews";
import { registerMessagingRoutes } from "./modules/messaging";
import { registerNotificationRoutes, consumeOutboxNotifications } from "./modules/notifications";
import { registerAdminRoutes } from "./modules/admin";
import { corsWhitelist, installErrorHandler, securityHeaders } from "./http";
import { runMaintenance } from "./maintenance";
import type { AppEnv, Env } from "./types";

registerAuth(accountsAuth);
export const app = new Hono<AppEnv>();
app.use("*", securityHeaders);
app.use("*", corsWhitelist);
installErrorHandler(app);
app.get("/health", c => c.json({ ok: true, service: "amal-backend" }));
app.get("/api/v1", c => c.json({ name: "AMAL API", version: "v1" }));
registerAccountsRoutes(app);
registerCatalogRoutes(app);
registerCustomerRoutes(app);
registerArtisanRoutes(app);
registerReelsRoutes(app);
registerAdvertisingRoutes(app);
registerRequestRoutes(app);
registerQuoteRoutes(app);
registerServiceRoutes(app);
registerReviewRoutes(app);
registerMessagingRoutes(app);
registerNotificationRoutes(app);
registerAdminRoutes(app);

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    if (event.cron === "0 3 * * *") {
      ctx.waitUntil(runCatalogSearchMaintenance(env.DB));
      return;
    }
    ctx.waitUntil(Promise.all([
      runMaintenance(env.DB),
      runAccountsMaintenance(env.DB),
      consumeOutboxNotifications(env.DB),
    ]).then(() => undefined));
  },
};
