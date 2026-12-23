import { describe, expect, it } from "vitest";
import {
  conversationCreateSchema, messageCreateSchema, moderationCreateSchema, quoteCreateSchema, quoteDecisionSchema,
  requestCreateSchema, reviewCreateSchema, serviceStatusSchema,
} from "@amal/schemas";

const id = "01ARZ3NDEKTSV4RRFFQ69G5FC2";

describe("workflow schemas", () => {
  it("validates request and quote payloads", () => {
    expect(requestCreateSchema.safeParse({ categoryId: id, title: "Repair plumbing", description: "Water leak in the kitchen", commune: "El Eulma", latitude: 36.15, longitude: 5.69 }).success).toBe(true);
    expect(requestCreateSchema.safeParse({ categoryId: id, title: "Repair plumbing", description: "Water leak in the kitchen", commune: "El Eulma", latitude: 36.15 }).success).toBe(false);
    expect(quoteCreateSchema.safeParse({ requestId: id, amount: 4500, estimatedDays: 2 }).success).toBe(true);
    expect(quoteCreateSchema.safeParse({ requestId: id, amount: -1 }).success).toBe(false);
    expect(quoteDecisionSchema.safeParse({ decision: "accepted" }).success).toBe(true);
  });

  it("validates service, review, message and moderation payloads", () => {
    expect(serviceStatusSchema.safeParse({ status: "completed" }).success).toBe(true);
    expect(serviceStatusSchema.safeParse({ status: "pending" }).success).toBe(false);
    expect(reviewCreateSchema.safeParse({ serviceId: id, rating: 5, comment: "Excellent work" }).success).toBe(true);
    expect(reviewCreateSchema.safeParse({ serviceId: id, rating: 6 }).success).toBe(false);
    expect(conversationCreateSchema.safeParse({ requestId: id }).success).toBe(true);
    expect(messageCreateSchema.safeParse({ body: "Hello" }).success).toBe(true);
    expect(messageCreateSchema.safeParse({ body: "" }).success).toBe(false);
    expect(moderationCreateSchema.safeParse({ targetType: "review", targetId: id, reason: "Please review this content" }).success).toBe(true);
    expect(moderationCreateSchema.safeParse({ targetType: "other", targetId: id, reason: "bad" }).success).toBe(false);
  });
});
