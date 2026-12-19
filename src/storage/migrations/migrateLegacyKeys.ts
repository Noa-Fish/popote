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

async function migrateLegacyKey(
  key: string,
  handler: (parsed: unknown) => Promise<void>
): Promise<void> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    await handler(parsed);
    window.localStorage.removeItem(key);
  } catch {
    // Ignore malformed legacy payload
  }
}

export async function migrateLegacyLocalStorage(
  storage: StorageAdapter,
  householdId: string
): Promise<void> {
  if (typeof window === "undefined" || !window.localStorage) return;

  const alreadyMigrated = await storage.meta.getFlag(LEGACY_MIGRATION_FLAG);
  if (!alreadyMigrated) {
    await migrateLegacyKey(LEGACY_FAVS_KEY, async (parsed) => {
      if (!Array.isArray(parsed)) return;
      for (const id of parsed) {
        if (typeof id === "string" && id.trim()) {
          await storage.interactions.setFavorite(householdId, id, true);
        }
      }
    });

    await migrateLegacyKey(LEGACY_NOTES_KEY, async (parsed) => {
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      for (const [recipeId, content] of Object.entries(parsed)) {
        if (typeof content === "string" && content.trim()) {
          await storage.interactions.saveNote(householdId, recipeId, content);
        }
      }
    });

    await storage.meta.setFlag(LEGACY_MIGRATION_FLAG, true);
  }

  const stockMigrated = await storage.meta.getFlag(LEGACY_STOCK_MIGRATION_FLAG);
  if (!stockMigrated) {
    await migrateLegacyKey(LEGACY_STOCK_KEY, async (parsed) => {
      if (!Array.isArray(parsed)) return;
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
    });

    await storage.meta.setFlag(LEGACY_STOCK_MIGRATION_FLAG, true);
  }
}
