import { Hono } from "hono";
import { ulid } from "ulid";
import { publishOutbox } from "@amal/events";
import { emptyInputSchema, reviewCreateSchema, type ReviewCreate } from "@amal/schemas";
import { validateInput } from "../../http";
import { accountsAuth } from "../accounts";
import { getCompletedServiceForReview } from "../services";
import { executeReviewBatch } from "./services/transaction.service";
import type { AppEnv } from "../../types";
export function registerReviewRoutes(app: Hono<AppEnv>) {
  const base="/api/v1/reviews";
  app.post(base,accountsAuth.requireAuth(),accountsAuth.requireRole(["customer"]),accountsAuth.requirePermission("customers:profile:manage"),validateInput(reviewCreateSchema),async c=>{
    const input=c.get("validatedInput") as ReviewCreate,userId=c.get("auth").userId??"";
    const service=await getCompletedServiceForReview(c.env.DB,input.serviceId,userId);
    if(!service)return c.json({status:404,title:"Completed service not found"},404);
    const id=ulid(),now=Date.now();
    await executeReviewBatch(c.env.DB,[
      c.env.DB.prepare("INSERT INTO reviews(id,service_id,customer_id,artisan_id,rating,comment,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(id,input.serviceId,userId,service.artisan_id,input.rating,input.comment??null,now,now),
      ...publishOutbox(c.env.DB,{id:ulid(),aggregateId:id,aggregateType:"Review",eventType:"Reviews.Created",schemaVersion:1,partitionKey:service.artisan_id,payload:{reviewId:id,artisanId:service.artisan_id,recipientId:service.artisan_id,customerId:userId,rating:input.rating},createdAt:now})
    ]);
    return c.json({id},201);
  });
  app.get(base+"/me",accountsAuth.requireAuth(),accountsAuth.requireRole(["customer"]),accountsAuth.requirePermission("customers:profile:manage"),validateInput(emptyInputSchema,"none"),async c=>{const userId=c.get("auth").userId??"";const rows=await c.env.DB.prepare("SELECT id,service_id,rating,comment,created_at FROM reviews WHERE customer_id=? ORDER BY created_at DESC LIMIT 100").bind(userId).all();return c.json({reviews:rows.results});});
  app.get(base+"/artisan/:artisanId",validateInput(emptyInputSchema,"none"),async c=>{
    const rows=await c.env.DB.prepare("SELECT rating,comment,created_at FROM reviews WHERE artisan_id=? ORDER BY created_at DESC LIMIT 100").bind(c.req.param("artisanId")??"").all();
    return c.json({reviews:rows.results});
  });
}
