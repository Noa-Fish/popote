import type { SupabaseClient } from "@supabase/supabase-js";

export type ActivityEventType =
  | "recipe_viewed"
  | "theme_opened"
  | "recipe_favorited"
  | "recipe_cooked";

export interface UserActivitySnapshot {
  recentRecipeIds: string[];
  recentThemeIds: string[];
  cookedRecipeIds: string[];
  viewedRecipeIds: string[];
  themeClickCounts: Record<string, number>;
}

const MAX_RECENT_RECIPES = 30;
const MAX_RECENT_THEMES = 15;
const MAX_THEME_CLICKS = 10;
const STORAGE_PREFIX = "popote_activity_v1:";

const RECIPE_EVENT_TYPES = new Set<ActivityEventType>([
  "recipe_viewed",
  "recipe_favorited",
  "recipe_cooked",
]);

function emptySnapshot(): UserActivitySnapshot {
  return {
    recentRecipeIds: [],
    recentThemeIds: [],
    cookedRecipeIds: [],
    viewedRecipeIds: [],
    themeClickCounts: {},
  };
}

function getStorageKey(userId?: string | null): string {
  const scope = userId?.trim() || "local";
  return `${STORAGE_PREFIX}${scope}`;
}

function dedupeCapped(items: readonly string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const id = typeof raw === "string" ? raw.trim() : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= limit) break;
  }
  return out;
}

function sanitizeClickCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      continue;
    }
    out[cleanKey] = Math.min(MAX_THEME_CLICKS, Math.floor(value));
  }
  return out;
}

function writeCachedActivity(userId: string | null | undefined, snapshot: UserActivitySnapshot): void {
  try {
    if (typeof localStorage === "undefined") return;
    const payload: UserActivitySnapshot = {
      recentRecipeIds: dedupeCapped(snapshot.recentRecipeIds, MAX_RECENT_RECIPES),
      recentThemeIds: dedupeCapped(snapshot.recentThemeIds, MAX_RECENT_THEMES),
      cookedRecipeIds: dedupeCapped(snapshot.cookedRecipeIds, MAX_RECENT_RECIPES),
      viewedRecipeIds: dedupeCapped(snapshot.viewedRecipeIds, MAX_RECENT_RECIPES),
      themeClickCounts: sanitizeClickCounts(snapshot.themeClickCounts),
    };
    localStorage.setItem(getStorageKey(userId), JSON.stringify(payload));
  } catch {
    // ignore storage errors (quota, private mode)
  }
}

export function readCachedActivity(userId?: string | null): UserActivitySnapshot {
  try {
    if (typeof localStorage === "undefined") {
      return emptySnapshot();
    }
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) {
      return emptySnapshot();
    }
    const parsed = JSON.parse(raw) as Partial<UserActivitySnapshot>;
    return {
      recentRecipeIds: Array.isArray(parsed.recentRecipeIds)
        ? dedupeCapped(parsed.recentRecipeIds, MAX_RECENT_RECIPES)
        : [],
      recentThemeIds: Array.isArray(parsed.recentThemeIds)
        ? dedupeCapped(parsed.recentThemeIds, MAX_RECENT_THEMES)
        : [],
      cookedRecipeIds: Array.isArray(parsed.cookedRecipeIds)
        ? dedupeCapped(parsed.cookedRecipeIds, MAX_RECENT_RECIPES)
        : [],
      viewedRecipeIds: Array.isArray(parsed.viewedRecipeIds)
        ? dedupeCapped(parsed.viewedRecipeIds, MAX_RECENT_RECIPES)
        : [],
      themeClickCounts: sanitizeClickCounts(parsed.themeClickCounts),
    };
  } catch {
    return emptySnapshot();
  }
}

export function recordLocalActivity(
  userId: string | null | undefined,
  eventType: ActivityEventType,
  targetId: string
): UserActivitySnapshot {
  const cleanId = targetId.trim();
  const current = readCachedActivity(userId);
  if (!cleanId) return current;

  let next: UserActivitySnapshot;
  if (RECIPE_EVENT_TYPES.has(eventType)) {
    next = {
      recentRecipeIds: dedupeCapped([cleanId, ...current.recentRecipeIds], MAX_RECENT_RECIPES),
      recentThemeIds: current.recentThemeIds,
      cookedRecipeIds:
        eventType === "recipe_cooked"
          ? dedupeCapped([cleanId, ...current.cookedRecipeIds], MAX_RECENT_RECIPES)
          : current.cookedRecipeIds,
      viewedRecipeIds:
        eventType === "recipe_viewed"
          ? dedupeCapped([cleanId, ...current.viewedRecipeIds], MAX_RECENT_RECIPES)
          : current.viewedRecipeIds,
      themeClickCounts: current.themeClickCounts,
    };
  } else {
    const prevCount = current.themeClickCounts[cleanId] ?? 0;
    next = {
      recentRecipeIds: current.recentRecipeIds,
      recentThemeIds: dedupeCapped([cleanId, ...current.recentThemeIds], MAX_RECENT_THEMES),
      cookedRecipeIds: current.cookedRecipeIds,
      viewedRecipeIds: current.viewedRecipeIds,
      themeClickCounts: {
        ...current.themeClickCounts,
        [cleanId]: Math.min(MAX_THEME_CLICKS, prevCount + 1),
      },
    };
  }

  writeCachedActivity(userId, next);
  return next;
}

export function trackUserActivity(
  client: SupabaseClient | null,
  params: {
    userId?: string | null;
    householdId?: string | null;
    eventType: ActivityEventType;
    targetId: string;
    metadata?: Record<string, unknown>;
    isOnline?: boolean;
  }
): UserActivitySnapshot {
  const snapshot = recordLocalActivity(params.userId, params.eventType, params.targetId);
  const cleanTargetId = params.targetId.trim().slice(0, 120);

  if (
    !cleanTargetId ||
    !client ||
    typeof client.from !== "function" ||
    !params.userId ||
    params.isOnline === false
  ) {
    return snapshot;
  }

  try {
    const query = client.from("user_activity_events").insert({
      user_id: params.userId,
      household_id: params.householdId ?? null,
      event_type: params.eventType,
      target_id: cleanTargetId,
      metadata: params.metadata ?? {},
    });
    if (query && typeof query.then === "function") {
      void query.then(
        () => {},
        () => {}
      );
    }
  } catch {
    // Fire-and-forget: never break UI for analytics writes
  }

  return snapshot;
}

interface RawActivityRow {
  event_type: ActivityEventType;
  target_id: string;
}

export async function fetchRecentUserActivity(
  client: SupabaseClient | null,
  userId: string,
  limit = 60
): Promise<UserActivitySnapshot> {
  const cached = readCachedActivity(userId);
  if (!client || typeof client.from !== "function" || !userId) {
    return cached;
  }

  try {
    const { data, error } = await client
      .from("user_activity_events")
      .select("event_type, target_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) {
      return cached;
    }

    const cloudRecipes: string[] = [];
    const cloudCooked: string[] = [];
    const cloudViewed: string[] = [];
    const cloudThemes: string[] = [];
    const cloudThemeCounts: Record<string, number> = {};

    for (const row of data as RawActivityRow[]) {
      if (RECIPE_EVENT_TYPES.has(row.event_type)) {
        cloudRecipes.push(row.target_id);
        if (row.event_type === "recipe_cooked") cloudCooked.push(row.target_id);
        if (row.event_type === "recipe_viewed") cloudViewed.push(row.target_id);
      } else if (row.event_type === "theme_opened") {
        cloudThemes.push(row.target_id);
        const id = row.target_id.trim();
        if (id) {
          cloudThemeCounts[id] = Math.min(MAX_THEME_CLICKS, (cloudThemeCounts[id] ?? 0) + 1);
        }
      }
    }

    // Prefer cloud counts when present; keep local-only themes without double counting on repeated loads.
    const mergedThemeCounts: Record<string, number> = { ...cached.themeClickCounts };
    for (const [themeId, count] of Object.entries(cloudThemeCounts)) {
      mergedThemeCounts[themeId] = count;
    }

    const merged: UserActivitySnapshot = {
      recentRecipeIds: dedupeCapped(
        [...cloudRecipes, ...cached.recentRecipeIds],
        MAX_RECENT_RECIPES
      ),
      recentThemeIds: dedupeCapped(
        [...cloudThemes, ...cached.recentThemeIds],
        MAX_RECENT_THEMES
      ),
      cookedRecipeIds: dedupeCapped(
        [...cloudCooked, ...cached.cookedRecipeIds],
        MAX_RECENT_RECIPES
      ),
      viewedRecipeIds: dedupeCapped(
        [...cloudViewed, ...cached.viewedRecipeIds],
        MAX_RECENT_RECIPES
      ),
      themeClickCounts: sanitizeClickCounts(mergedThemeCounts),
    };
    writeCachedActivity(userId, merged);
    return merged;
  } catch {
    return cached;
  }
}
