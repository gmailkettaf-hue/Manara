import { describe, expect, it } from "vitest";
import { reelDraftSchema, reelReportReviewSchema } from "@amal/schemas";
import {
  canPublishFreeReel,
  canTransitionPublicationState,
  DEFAULT_REELS_PUBLISHING_POLICY,
  isPubliclyDistributable,
  remainsInOwnerLibrary,
  REEL_PUBLICATION_STATES,
} from "../services/reels-policy.service";

describe("Reels publication lifecycle policy", () => {
  it("does not let the client choose whether a Reel is free", () => {
    expect(reelDraftSchema.safeParse({ mediaAssetId: "asset-1", isFree: false }).success).toBe(false);
    expect(reelDraftSchema.safeParse({ mediaAssetId: "asset-1" }).success).toBe(true);
  });
  it("validates report moderation decisions and rejects arbitrary states", () => {
    expect(reelReportReviewSchema.safeParse({ status: "reviewing" }).success).toBe(true);
    expect(reelReportReviewSchema.safeParse({ status: "resolved", note: "Reviewed" }).success).toBe(true);
    expect(reelReportReviewSchema.safeParse({ status: "pending" }).success).toBe(false);
    expect(reelReportReviewSchema.safeParse({ status: "deleted" }).success).toBe(false);
  });

  it("allows only the declared publication transitions", () => {
    const allowed: Array<[typeof REEL_PUBLICATION_STATES[number], typeof REEL_PUBLICATION_STATES[number]]> = [
      ["draft", "processing"],
      ["processing", "pending_review"],
      ["processing", "rejected"],
      ["pending_review", "published"],
      ["pending_review", "rejected"],
      ["rejected", "draft"],
      ["draft", "deleted"],
      ["processing", "deleted"],
      ["pending_review", "deleted"],
      ["published", "deleted"],
      ["rejected", "deleted"],
    ];

    for (const [current, next] of allowed) {
      expect(canTransitionPublicationState(current, next)).toBe(true);
    }

    for (const current of REEL_PUBLICATION_STATES) {
      for (const next of REEL_PUBLICATION_STATES) {
        if (!allowed.some(([from, to]) => from === current && to === next)) {
          expect(canTransitionPublicationState(current, next)).toBe(false);
        }
      }
    }
  });

  it("applies the one-active-free-Reel policy from one configurable source", () => {
    expect(DEFAULT_REELS_PUBLISHING_POLICY.freeActiveReelsPerArtisan).toBe(1);
    expect(canPublishFreeReel(0)).toBe(true);
    expect(canPublishFreeReel(1)).toBe(false);
    expect(canPublishFreeReel(1, { freeActiveReelsPerArtisan: 2 })).toBe(true);
    expect(canPublishFreeReel(2, { freeActiveReelsPerArtisan: 2 })).toBe(false);
    expect(canPublishFreeReel(0, { freeActiveReelsPerArtisan: 0 })).toBe(false);
  });

  it("rejects invalid counts and invalid policy values", () => {
    expect(() => canPublishFreeReel(-1)).toThrow(RangeError);
    expect(() => canPublishFreeReel(0.5)).toThrow(RangeError);
    expect(() => canPublishFreeReel(0, { freeActiveReelsPerArtisan: -1 })).toThrow(RangeError);
    expect(() => canPublishFreeReel(0, { freeActiveReelsPerArtisan: 1.5 })).toThrow(RangeError);
  });

  it("distributes only published Reels whose distribution is active", () => {
    expect(isPubliclyDistributable("published", "active")).toBe(true);
    expect(isPubliclyDistributable("published", "paused")).toBe(false);
    expect(isPubliclyDistributable("published", "expired")).toBe(false);
    expect(isPubliclyDistributable("pending_review", "active")).toBe(false);
  });

  it("keeps every non-deleted Reel in the owner library regardless of distribution", () => {
    expect(remainsInOwnerLibrary("published")).toBe(true);
    expect(remainsInOwnerLibrary("draft")).toBe(true);
    expect(remainsInOwnerLibrary("rejected")).toBe(true);
    expect(remainsInOwnerLibrary("deleted")).toBe(false);
  });
});
