import type { StockZone } from "../../domain/models/stock";
import type { StorageAdapter } from "../contracts";

const LEGACY_MIGRATION_FLAG = "legacy_migrated_v1";
const LEGACY_STOCK_MIGRATION_FLAG = "legacy_stock_migrated_v1";
const LEGACY_FAVS_KEY = "jow_favs";
const LEGACY_NOTES_KEY = "jow_notes";
const LEGACY_STOCK_KEY = "jow_stock_v1";

function normalizeLegacyZone(zone: unknown): StockZone {
  if (zone === "placard" || zone === "congelateur" || zone === "frigo") {
    return zone;
  }
  return "frigo";
}

export async function migrateLegacyLocalStorage(
  storage: StorageAdapter,
  householdId: string
): Promise<void> {
  if (typeof window === "undefined" || !window.localStorage) return;

  const alreadyMigrated = await storage.meta.getFlag(LEGACY_MIGRATION_FLAG);
  if (!alreadyMigrated) {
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

  const stockMigrated = await storage.meta.getFlag(LEGACY_STOCK_MIGRATION_FLAG);
  if (!stockMigrated) {
    try {
      const rawStock = window.localStorage.getItem(LEGACY_STOCK_KEY);
      if (rawStock) {
        const parsed: unknown = JSON.parse(rawStock);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (!entry || typeof entry !== "object") continue;
            const row = entry as Record<string, unknown>;
            const name = typeof row.name === "string" ? row.name.trim() : "";
            if (!name) continue;
            await storage.stock.addStockItem(householdId, {
              ingredientId: typeof row.id === "string" ? row.id : "",
              name,
              qty: typeof row.qty === "number" && row.qty > 0 ? row.qty : 1,
              unit: typeof row.unit === "string" && row.unit.trim() ? row.unit : "pièce",
              zone: normalizeLegacyZone(row.zone),
              expiresAt: typeof row.expiresAt === "string" ? row.expiresAt : "",
              imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : "",
            });
          }
        }
        window.localStorage.removeItem(LEGACY_STOCK_KEY);
      }
    } catch {
      // Ignore malformed legacy stock
    }

    await storage.meta.setFlag(LEGACY_STOCK_MIGRATION_FLAG, true);
  }
}
