import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchRecentUserActivity,
  readCachedActivity,
  recordLocalActivity,
  trackUserActivity,
} from "../storage/adapters/supabase/activityCloudService";

describe("activityCloudService", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("caches, deduplicates, tracks granular event lists and theme click counts", () => {
    for (let i = 1; i <= 35; i += 1) {
      recordLocalActivity("user-1", "recipe_viewed", `r-${i}`);
    }
    recordLocalActivity("user-1", "recipe_viewed", "r-5");
    recordLocalActivity("user-1", "recipe_cooked", "c-1");
    recordLocalActivity("user-1", "recipe_cooked", "c-2");
    recordLocalActivity("user-1", "recipe_cooked", "c-1");

    for (let i = 1; i <= 20; i += 1) {
      recordLocalActivity("user-1", "theme_opened", `t-${i}`);
    }
    recordLocalActivity("user-1", "theme_opened", "t-2");
    recordLocalActivity("user-1", "theme_opened", "t-2");

    const snap = readCachedActivity("user-1");
    expect(snap.recentRecipeIds).toHaveLength(30);
    expect(snap.recentRecipeIds[0]).toBe("c-1");
    expect(snap.cookedRecipeIds).toEqual(["c-1", "c-2"]);
    expect(snap.viewedRecipeIds[0]).toBe("r-5");
    expect(snap.recentThemeIds).toHaveLength(15);
    expect(snap.recentThemeIds[0]).toBe("t-2");
    expect(snap.recentThemeIds[1]).toBe("t-20");
    expect(snap.themeClickCounts["t-2"]).toBe(3);

    // Isolated per user scope
    expect(readCachedActivity("user-2")).toEqual({
      recentRecipeIds: [],
      recentThemeIds: [],
      cookedRecipeIds: [],
      viewedRecipeIds: [],
      themeClickCounts: {},
    });
  });

  it("inserts into Supabase when online and skips network when offline or client is partial", () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ insert }));
    const client = { from } as unknown as SupabaseClient;

    trackUserActivity(client, {
      userId: "user-1",
      householdId: "hh-1",
      eventType: "recipe_viewed",
      targetId: "rec-42",
      metadata: { source: "catalog" },
      isOnline: true,
    });

    expect(from).toHaveBeenCalledWith("user_activity_events");
    expect(insert).toHaveBeenCalledWith({
      user_id: "user-1",
      household_id: "hh-1",
      event_type: "recipe_viewed",
      target_id: "rec-42",
      metadata: { source: "catalog" },
    });

    from.mockClear();
    trackUserActivity(client, {
      userId: "user-1",
      householdId: "hh-1",
      eventType: "theme_opened",
      targetId: "season",
      isOnline: false,
    });
    expect(from).not.toHaveBeenCalled();
    expect(readCachedActivity("user-1").recentThemeIds).toEqual(["season"]);
    expect(readCachedActivity("user-1").themeClickCounts.season).toBe(1);

    // Partial mock client without `.from` must not throw
    const partialClient = {} as SupabaseClient;
    const snap = trackUserActivity(partialClient, {
      userId: "user-1",
      eventType: "recipe_cooked",
      targetId: "rec-99",
      isOnline: true,
    });
    expect(snap.recentRecipeIds[0]).toBe("rec-99");
    expect(snap.cookedRecipeIds).toEqual(["rec-99"]);
  });

  it("fetches recent cloud events and merges them without double-counting theme clicks", async () => {
    recordLocalActivity("user-1", "recipe_viewed", "local-1");
    recordLocalActivity("user-1", "theme_opened", "quick");
    recordLocalActivity("user-1", "theme_opened", "pasta");

    const limit = vi.fn().mockResolvedValue({
      data: [
        { event_type: "recipe_favorited", target_id: "cloud-1" },
        { event_type: "recipe_viewed", target_id: "cloud-2" },
        { event_type: "theme_opened", target_id: "pasta" },
        { event_type: "theme_opened", target_id: "pasta" },
        { event_type: "recipe_cooked", target_id: "cloud-1" },
      ],
      error: null,
    });
    const order = vi.fn(() => ({ limit }));
    const eq = vi.fn(() => ({ order }));
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient;

    const merged = await fetchRecentUserActivity(client, "user-1");
    expect(from).toHaveBeenCalledWith("user_activity_events");
    expect(merged.recentRecipeIds).toEqual(["cloud-1", "cloud-2", "local-1"]);
    expect(merged.cookedRecipeIds).toEqual(["cloud-1"]);
    expect(merged.viewedRecipeIds).toEqual(["cloud-2", "local-1"]);
    expect(merged.recentThemeIds).toEqual(["pasta", "quick"]);
    expect(merged.themeClickCounts).toEqual({ pasta: 2, quick: 1 });
    expect(readCachedActivity("user-1")).toEqual(merged);
  });
});
