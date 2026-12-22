import { describe, expect, it } from "vitest";
import {
  feedbackReactionItemId,
  summarizeReactions,
  toggleReactionOptimistic,
  validateFeedbackMessage,
} from "../domain/services/roadmapService";
import type { RoadmapReaction } from "../domain/models/whatsNew";

describe("roadmapService", () => {
  it("builds stable reaction keys for community feedback items", () => {
    expect(feedbackReactionItemId("abc-123")).toBe("feedback:abc-123");
  });

  it("summarizes counts and active state per emoji", () => {
    const reactions: RoadmapReaction[] = [
      { itemId: "e4-tastes-equipment", userId: "u1", emoji: "fire" },
      { itemId: "e4-tastes-equipment", userId: "u2", emoji: "fire" },
      { itemId: "e4-tastes-equipment", userId: "u1", emoji: "heart" },
      { itemId: "other-item", userId: "u1", emoji: "thumbs_up" },
    ];

    const summary = summarizeReactions(reactions, "e4-tastes-equipment", "u1");
    expect(summary.find((s) => s.key === "fire")).toMatchObject({
      count: 2,
      reactedByMe: true,
    });
    expect(summary.find((s) => s.key === "heart")).toMatchObject({
      count: 1,
      reactedByMe: true,
    });
    expect(summary.find((s) => s.key === "thumbs_up")).toMatchObject({
      count: 0,
      reactedByMe: false,
    });
  });

  it("toggles reactions optimistically on add and remove", () => {
    const added = toggleReactionOptimistic([], "e4", "fire", "u1");
    expect(added.added).toBe(true);
    expect(added.next).toEqual([{ itemId: "e4", userId: "u1", emoji: "fire" }]);

    const removed = toggleReactionOptimistic(added.next, "e4", "fire", "u1");
    expect(removed.added).toBe(false);
    expect(removed.next).toEqual([]);
  });

  it("validates feedback message length cleanly", () => {
    expect(validateFeedbackMessage("  ab ")).toEqual({
      ok: false,
      error: "Écrivez au moins 3 caractères.",
    });
    expect(validateFeedbackMessage("  Plus de recettes express  ")).toEqual({
      ok: true,
      value: "Plus de recettes express",
    });
    expect(validateFeedbackMessage("a".repeat(501))).toEqual({
      ok: false,
      error: "Maximum 500 caractères.",
    });
  });
});
