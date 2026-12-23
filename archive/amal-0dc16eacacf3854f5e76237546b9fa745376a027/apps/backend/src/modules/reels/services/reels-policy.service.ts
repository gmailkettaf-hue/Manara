export const REEL_PUBLICATION_STATES = [
  "draft",
  "processing",
  "pending_review",
  "published",
  "rejected",
  "deleted",
] as const;

export type ReelPublicationState = (typeof REEL_PUBLICATION_STATES)[number];

export const REEL_DISTRIBUTION_STATES = [
  "active",
  "paused",
  "expired",
  "suspended",
] as const;

export type ReelDistributionState = (typeof REEL_DISTRIBUTION_STATES)[number];

export interface ReelsPublishingPolicy {
  freeActiveReelsPerArtisan: number;
}

/**
 * Initial product policy. Keep it in one place so Reels can change it
 * without changing other applications or spreading constants across routes.
 */
export const DEFAULT_REELS_PUBLISHING_POLICY: Readonly<ReelsPublishingPolicy> = {
  freeActiveReelsPerArtisan: 1,
};

const PUBLICATION_TRANSITIONS: Readonly<
  Record<ReelPublicationState, readonly ReelPublicationState[]>
> = {
  draft: ["processing", "deleted"],
  processing: ["pending_review", "rejected", "deleted"],
  pending_review: ["published", "rejected", "deleted"],
  published: ["deleted"],
  rejected: ["draft", "deleted"],
  deleted: [],
};

export function canTransitionPublicationState(
  current: ReelPublicationState,
  next: ReelPublicationState,
): boolean {
  return PUBLICATION_TRANSITIONS[current].includes(next);
}

export function canPublishFreeReel(
  activeFreeReels: number,
  policy: Readonly<ReelsPublishingPolicy> = DEFAULT_REELS_PUBLISHING_POLICY,
): boolean {
  if (!Number.isSafeInteger(activeFreeReels) || activeFreeReels < 0) {
    throw new RangeError("activeFreeReels must be a non-negative safe integer");
  }

  if (!Number.isSafeInteger(policy.freeActiveReelsPerArtisan) ||
      policy.freeActiveReelsPerArtisan < 0) {
    throw new RangeError("freeActiveReelsPerArtisan must be a non-negative safe integer");
  }

  return activeFreeReels < policy.freeActiveReelsPerArtisan;
}

/**
 * Publication and distribution are independent. A published Reel may stop
 * appearing in the public feed while remaining in its owner's library.
 */
export function isPubliclyDistributable(
  publication: ReelPublicationState,
  distribution: ReelDistributionState,
): boolean {
  return publication === "published" && distribution === "active";
}

export function remainsInOwnerLibrary(publication: ReelPublicationState): boolean {
  return publication !== "deleted";
}
