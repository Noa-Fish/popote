import type { AppMetaRepository, StorageAdapter } from "../../contracts";
import { openPopoteDb, type PopoteDatabase } from "./db";
import { IndexedDbHouseholdRepo } from "./IndexedDbHouseholdRepo";
import { IndexedDbInteractionRepo } from "./IndexedDbInteractionRepo";
import { IndexedDbRecipeRepo } from "./IndexedDbRecipeRepo";
import { IndexedDbStockRepo } from "./IndexedDbStockRepo";
import { IndexedDbZoneRepo } from "./IndexedDbZoneRepo";

class IndexedDbMetaRepo implements AppMetaRepository {
  constructor(private readonly dbPromise: Promise<PopoteDatabase>) {}

  async getFlag(key: string): Promise<boolean> {
    const db = await this.dbPromise;
    const row = await db.get("app_meta", key);
    return Boolean(row?.value);
  }

  async setFlag(key: string, value: boolean): Promise<void> {
    const db = await this.dbPromise;
    await db.put("app_meta", { key, value });
  }
}

export function createIndexedDbStorageAdapter(dbName = "popote_db"): StorageAdapter {
  const dbPromise = openPopoteDb(dbName);
  let closed = false;

  return {
    households: new IndexedDbHouseholdRepo(dbPromise),
    recipes: new IndexedDbRecipeRepo(dbPromise),
    interactions: new IndexedDbInteractionRepo(dbPromise),
    stock: new IndexedDbStockRepo(dbPromise),
    zones: new IndexedDbZoneRepo(dbPromise),
    meta: new IndexedDbMetaRepo(dbPromise),
    close: () => {
      if (closed) return;
      closed = true;
      void dbPromise.then((db) => db.close());
    },
  };
}
