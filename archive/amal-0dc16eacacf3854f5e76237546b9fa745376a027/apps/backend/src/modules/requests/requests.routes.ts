import { Hono } from "hono";
import { ulid } from "ulid";
import { publishOutbox } from "@amal/events";
import { emptyInputSchema, requestCreateSchema, type RequestCreate } from "@amal/schemas";
import { validateInput } from "../../http";
import { accountsAuth } from "../accounts";
import type { AppEnv } from "../../types";
import { executeRequestBatch } from "./services/transaction.service";
export function registerRequestRoutes(app: Hono<AppEnv>) {
 const base="/api/v1/requests",auth=accountsAuth.requireAuth(),customer=accountsAuth.requireRole(["customer"]),artisan=accountsAuth.requireRole(["artisan"]);
 const customerPermission=accountsAuth.requirePermission("customers:profile:manage"),artisanPermission=accountsAuth.requirePermission("artisans:profile:manage");
 app.post(base,auth,customer,customerPermission,validateInput(requestCreateSchema),async c=>{const v=c.get("validatedInput") as RequestCreate,id=ulid(),now=Date.now(),userId=c.get("auth").userId;await executeRequestBatch(c.env.DB,[c.env.DB.prepare("INSERT INTO service_requests(id,customer_id,category_id,item_id,title,description,commune,latitude,longitude,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(id,userId,v.categoryId,v.itemId??null,v.title,v.description,v.commune,v.latitude??null,v.longitude??null,now,now),...publishOutbox(c.env.DB,{id:ulid(),aggregateId:id,aggregateType:"ServiceRequest",eventType:"Requests.Created",schemaVersion:1,partitionKey:userId,payload:{requestId:id,customerId:userId},createdAt:now})]);return c.json({id,status:"open"},201);});
 app.get(base+"/me",auth,customer,customerPermission,validateInput(emptyInputSchema,"none"),async c=>{const x=await c.env.DB.prepare("SELECT * FROM service_requests WHERE customer_id=? ORDER BY created_at DESC LIMIT 100").bind(c.get("auth").userId).all();return c.json({requests:x.results});});
 app.get(base+"/open",auth,artisan,artisanPermission,validateInput(emptyInputSchema,"none"),async c=>{const x=await c.env.DB.prepare("SELECT id,category_id,title,description,commune,created_at,status FROM service_requests WHERE status IN ('open','quoted') ORDER BY created_at DESC LIMIT 100").all();return c.json({requests:x.results});});
}
