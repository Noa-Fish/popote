import type { StorageAdapter } from "../contracts";

const LEGACY_MIGRATION_FLAG = "legacy_migrated_v1";
const LEGACY_FAVS_KEY = "jow_favs";
const LEGACY_NOTES_KEY = "jow_notes";

export async function migrateLegacyLocalStorage(
  storage: StorageAdapter,
  householdId: string
): Promise<void> {
  if (typeof window === "undefined" || !window.localStorage) return;

  const alreadyMigrated = await storage.meta.getFlag(LEGACY_MIGRATION_FLAG);
  if (alreadyMigrated) return;

  try {
    const rawFavs = window.localStorage.getItem(LEGACY_FAVS_KEY);
    if (rawFavs) {
      const parsed: unknown = JSON.parse(rawFavs);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === "string" && id.trim()) {
            await storage.interactions.setFavorite(householdId, id, true);
          }
        }
      }
      window.localStorage.removeItem(LEGACY_FAVS_KEY);
    }
  } catch {
    // Ignore malformed legacy favorites
  }

  try {
    const rawNotes = window.localStorage.getItem(LEGACY_NOTES_KEY);
    if (rawNotes) {
      const parsed: unknown = JSON.parse(rawNotes);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [recipeId, content] of Object.entries(parsed)) {
          if (typeof content === "string" && content.trim()) {
            await storage.interactions.saveNote(householdId, recipeId, content);
          }
        }
      }
      window.localStorage.removeItem(LEGACY_NOTES_KEY);
    }
  } catch {
    // Ignore malformed legacy notes
  }

  await storage.meta.setFlag(LEGACY_MIGRATION_FLAG, true);
}
