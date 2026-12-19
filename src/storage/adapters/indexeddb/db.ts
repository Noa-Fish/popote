import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
  type IDBPObjectStore,
  type StoreNames,
} from "idb";
import type { Household } from "../../../domain/models/household";
import type { RawIngredient } from "../../../domain/models/ingredient";
import type { Recipe } from "../../../domain/models/recipe";
import type { StockItem } from "../../../domain/models/stock";

export interface StoredRecipeRecord {
  householdId: string;
  id: string;
  slug: string;
  order: number;
  recipe: Recipe;
}

export interface StoredIngredientRecord {
  householdId: string;
  id: string;
  ingredient: RawIngredient;
}

export interface StoredFavoriteRecord {
  householdId: string;
  recipeId: string;
  updatedAt: string;
}

export interface StoredNoteRecord {
  householdId: string;
  recipeId: string;
  content: string;
  updatedAt: string;
}

export interface AppMetaRecord {
  key: string;
  value: boolean;
}

export type SyncEntity =
  | "household_recipes"
  | "household_ingredients"
  | "recipe_favorites"
  | "recipe_notes"
  | "household_stock";

export type SyncOperation = "upsert" | "delete" | "replace_pack" | "clear_pack";

export interface SyncQueueRecord {
  id?: number;
  entity: SyncEntity;
  op: SyncOperation;
  householdId: string;
  recordKey: string;
  payload: unknown;
  createdAt: string;
}

export interface PopoteDBSchema extends DBSchema {
  households: {
    key: string;
    value: Household;
  };
  household_recipes: {
    key: [string, string];
    value: StoredRecipeRecord;
    indexes: {
      by_household: string;
      by_household_slug: [string, string];
    };
  };
  household_ingredients: {
    key: [string, string];
    value: StoredIngredientRecord;
    indexes: {
      by_household: string;
    };
  };
  recipe_favorites: {
    key: [string, string];
    value: StoredFavoriteRecord;
    indexes: {
      by_household: string;
    };
  };
  recipe_notes: {
    key: [string, string];
    value: StoredNoteRecord;
    indexes: {
      by_household: string;
    };
  };
  household_stock: {
    key: [string, string];
    value: StockItem;
    indexes: {
      by_household: string;
    };
  };
  app_meta: {
    key: string;
    value: AppMetaRecord;
  };
  sync_queue: {
    key: number;
    value: SyncQueueRecord;
    indexes: {
      by_household: string;
    };
  };
}

export type PopoteDatabase = IDBPDatabase<PopoteDBSchema>;

type HouseholdStoreName =
  | "household_recipes"
  | "household_ingredients"
  | "recipe_favorites"
  | "recipe_notes"
  | "household_stock";

function ensureHouseholdStore<Name extends HouseholdStoreName>(
  db: PopoteDatabase,
  name: Name,
  idField: keyof PopoteDBSchema[Name]["value"] & string
): IDBPObjectStore<PopoteDBSchema, StoreNames<PopoteDBSchema>[], Name, "versionchange"> | null {
  if (db.objectStoreNames.contains(name)) return null;
  const store = db.createObjectStore(name, { keyPath: ["householdId", idField] });
  store.createIndex("by_household", "householdId");
  return store;
}

export async function openPopoteDb(dbName = "popote_db"): Promise<PopoteDatabase> {
  return openDB<PopoteDBSchema>(dbName, 3, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("households")) {
        db.createObjectStore("households", { keyPath: "id" });
      }

      const recipeStore = ensureHouseholdStore(db, "household_recipes", "id");
      recipeStore?.createIndex("by_household_slug", ["householdId", "slug"]);
      ensureHouseholdStore(db, "household_ingredients", "id");
      ensureHouseholdStore(db, "recipe_favorites", "recipeId");
      ensureHouseholdStore(db, "recipe_notes", "recipeId");
      ensureHouseholdStore(db, "household_stock", "uid");

      if (!db.objectStoreNames.contains("app_meta")) {
        db.createObjectStore("app_meta", { keyPath: "key" });
      }

      if (!db.objectStoreNames.contains("sync_queue")) {
        const queueStore = db.createObjectStore("sync_queue", {
          keyPath: "id",
          autoIncrement: true,
        });
        queueStore.createIndex("by_household", "householdId");
      }
    },
  });
}
