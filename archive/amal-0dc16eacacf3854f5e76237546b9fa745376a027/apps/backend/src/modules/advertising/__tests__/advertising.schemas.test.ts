import { describe, expect, it } from "vitest";
import { advertisingCampaignInputSchema, advertisingCreativeInputSchema, advertisingEventInputSchema } from "../advertising.routes";

describe("Advertising input contracts", () => {
  it("requires a valid positive campaign schedule and non-negative planning budget", () => {
    const valid = { name: "Campaign Alpha", objective: "awareness", budgetMinor: 25000, startsAt: 1000, endsAt: 2000 };
    expect(advertisingCampaignInputSchema.safeParse(valid).success).toBe(true);
    expect(advertisingCampaignInputSchema.safeParse({ ...valid, endsAt: 1000 }).success).toBe(false);
    expect(advertisingCampaignInputSchema.safeParse({ ...valid, budgetMinor: -1 }).success).toBe(false);
  });
  it("accepts HTTPS creative destinations and rejects unsafe schemes", () => {
    const valid = { title: "Creative One", assetId: "asset-1", destinationUrl: "https://example.com/offer" };
    expect(advertisingCreativeInputSchema.safeParse(valid).success).toBe(true);
    expect(advertisingCreativeInputSchema.safeParse({ ...valid, destinationUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(advertisingCreativeInputSchema.safeParse({ ...valid, destinationUrl: "http://example.com" }).success).toBe(false);
  });
  it("restricts measurement to known app surfaces and event types", () => {
    const valid = { creativeId: "01ARZ3NDEKTSV4RRFFQ69G5FAV", event: "impression", surface: "core" };
    expect(advertisingEventInputSchema.safeParse(valid).success).toBe(true);
    expect(advertisingEventInputSchema.safeParse({ ...valid, surface: "unknown" }).success).toBe(false);
  });
});
