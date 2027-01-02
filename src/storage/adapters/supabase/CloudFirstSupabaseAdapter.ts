import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_LOCAL_HOUSEHOLD,
  SHARED_CATALOG_HOUSEHOLD_ID,
} from "../../../domain/models/household";
import type { RawIngredient } from "../../../domain/models/ingredient";
import type { Recipe } from "../../../domain/models/recipe";
import type {
  AddStockInput,
  StockItem,
  StockZone,
  UpdateStockInput,
} from "../../../domain/models/stock";
import {
  isSameStockMergeKey,
  resolveNextInitialQty,
  toIsoDate,
} from "../../../domain/services/stockService";
import type {
  RecipeInteractionRepository,
  RecipeRepository,
  StockRepository,
  StorageAdapter,
} from "../../contracts";
import { openPopoteDb, type PopoteDatabase } from "../indexeddb/db";
import { createIndexedDbStorageAdapter } from "../indexeddb/IndexedDbStorageAdapter";

export interface CloudFirstSupabaseAdapterOptions {
  client: SupabaseClient;
  dbName?: string;
  isOnline?: () => boolean;
}

interface RemoteRecipeRow {
  household_id: string;
  id: string;
  slug: string;
  sort_order: number;
  payload: Recipe;
  updated_at: string;
}

interface RemoteIngredientRow {
  household_id: string;
  id: string;
  payload: RawIngredient;
  updated_at: string;
}

interface RemoteFavoriteRow {
  household_id: string;
  recipe_id: string;
  updated_at: string;
}

interface RemoteNoteRow {
  household_id: string;
  recipe_id: string;
  content: string;
  updated_at: string;
}

interface RemoteStockRow {
  household_id: string;
  uid: string;
  ingredient_id: string;
  name: string;
  qty: number;
  initial_qty?: number | null;
  unit: string;
  zone: StockZone;
  expires_at: string;
  image_url: string;
  added_at: string;
  updated_at: string;
}

const CATALOG_FINGERPRINT_KEY = "popote_catalog_updated_at";
const OFFLINE_ERROR_MESSAGE = "Mode hors ligne — connexion requise pour modifier vos données.";

function defaultIsOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

function generateUid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readCatalogFingerprint(): string | null {
  try {
    return typeof localStorage !== "undefined"
      ? localStorage.getItem(CATALOG_FINGERPRINT_KEY)
      : null;
  } catch {
    return null;
  }
}

function writeCatalogFingerprint(value: string): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CATALOG_FINGERPRINT_KEY, value);
    }
  } catch {
    // ignore storage errors
  }
}

function toRemoteStockRow(item: StockItem) {
  return {
    household_id: item.householdId,
    uid: item.uid,
    ingredient_id: item.ingredientId,
    name: item.name,
    qty: item.qty,
    initial_qty: item.initialQty != null && item.initialQty > 0 ? item.initialQty : null,
    unit: item.unit,
    zone: item.zone,
    expires_at: item.expiresAt,
    image_url: item.imageUrl,
    added_at: item.addedAt,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

export function createCloudFirstSupabaseAdapter(
  options: CloudFirstSupabaseAdapterOptions
): StorageAdapter {
  const { client, dbName = "popote_db", isOnline = defaultIsOnline } = options;

  const local = createIndexedDbStorageAdapter(dbName);
  const dbPromise: Promise<PopoteDatabase> = openPopoteDb(dbName);

  // Incremented before every write so an in-flight pull can never overwrite newer local state.
  let mutationEpoch = 0;
  let catalogChecked = false;
  let catalogRefreshInFlight: Promise<boolean> | null = null;
  const householdRefreshInFlight = new Map<string, Promise<boolean>>();

  function requireOnline(): void {
    if (!isOnline()) {
      throw new Error(OFFLINE_ERROR_MESSAGE);
    }
  }

  async function fetchAllPages<T>(
    buildQuery: (
      from: number,
      to: number
    ) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
  ): Promise<T[]> {
    const pageSize = 1000;
    const all: T[] = [];
    let from = 0;

    while (true) {
      const to = from + pageSize - 1;
      const { data, error } = await buildQuery(from, to);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as T[];
      all.push(...rows);
      if (rows.length < pageSize) break;
      from += pageSize;
    }

    return all;
  }

  async function refreshCatalogIfNeeded(): Promise<boolean> {
    if (!isOnline()) return false;
    if (catalogRefreshInFlight) return catalogRefreshInFlight;

    catalogRefreshInFlight = (async () => {
      const catalogHouseholdId = SHARED_CATALOG_HOUSEHOLD_ID;
      const db = await dbPromise;
      const localRecipeCount = await db.countFromIndex(
        "household_recipes",
        "by_household",
        catalogHouseholdId
      );
      if (catalogChecked && localRecipeCount > 0) return false;

      // Lightweight check: fetch only the latest updated_at timestamp before downloading the catalog.
      const { data: latestRows, error: latestError } = await client
        .from("household_recipes")
        .select("updated_at")
        .eq("household_id", catalogHouseholdId)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (latestError) throw new Error(latestError.message);

      const remoteUpdatedAt =
        (latestRows?.[0] as { updated_at?: string } | undefined)?.updated_at ?? null;
      const localFingerprint = readCatalogFingerprint();

      if (
        localRecipeCount > 0 &&
        remoteUpdatedAt &&
        localFingerprint === remoteUpdatedAt
      ) {
        catalogChecked = true;
        return false;
      }

      const [remoteRecipes, remoteIngredients] = await Promise.all([
        fetchAllPages<RemoteRecipeRow>((from, to) =>
          client
            .from("household_recipes")
            .select("household_id,id,slug,sort_order,payload,updated_at")
            .eq("household_id", catalogHouseholdId)
            .order("sort_order", { ascending: true })
            .range(from, to)
        ),
        fetchAllPages<RemoteIngredientRow>((from, to) =>
          client
            .from("household_ingredients")
            .select("household_id,id,payload,updated_at")
            .eq("household_id", catalogHouseholdId)
            .order("id", { ascending: true })
            .range(from, to)
        ),
      ]);

      const tx = db.transaction(["household_recipes", "household_ingredients"], "readwrite");

      if (remoteRecipes.length > 0) {
        const recipeStore = tx.objectStore("household_recipes");
        const existingKeys = await recipeStore.index("by_household").getAllKeys(catalogHouseholdId);
        for (const key of existingKeys) await recipeStore.delete(key);
        for (const row of remoteRecipes) {
          await recipeStore.put({
            householdId: catalogHouseholdId,
            id: row.id,
            slug: row.slug,
            order: row.sort_order,
            recipe: row.payload,
          });
        }
      }

      if (remoteIngredients.length > 0) {
        const ingStore = tx.objectStore("household_ingredients");
        const existingKeys = await ingStore.index("by_household").getAllKeys(catalogHouseholdId);
        for (const key of existingKeys) await ingStore.delete(key);
        for (const row of remoteIngredients) {
          await ingStore.put({
            householdId: catalogHouseholdId,
            id: row.id,
            ingredient: row.payload,
          });
        }
      }

      await tx.done;

      if (remoteUpdatedAt) {
        writeCatalogFingerprint(remoteUpdatedAt);
      }
      catalogChecked = true;
      return remoteRecipes.length > 0 || remoteIngredients.length > 0;
    })().finally(() => {
      catalogRefreshInFlight = null;
    });

    return catalogRefreshInFlight;
  }

  async function refreshHousehold(householdId: string): Promise<boolean> {
    if (!isOnline() || !householdId) return false;
    const existing = householdRefreshInFlight.get(householdId);
    if (existing) return existing;

    const promise = (async () => {
      const startEpoch = mutationEpoch;
      const [favsRes, notesRes, stockRes] = await Promise.all([
        client
          .from("recipe_favorites")
          .select("household_id,recipe_id,updated_at")
          .eq("household_id", householdId),
        client
          .from("recipe_notes")
          .select("household_id,recipe_id,content,updated_at")
          .eq("household_id", householdId),
        client
          .from("household_stock")
          .select(
            "household_id,uid,ingredient_id,name,qty,initial_qty,unit,zone,expires_at,image_url,added_at,updated_at"
          )
          .eq("household_id", householdId),
      ]);

      if (favsRes.error) throw new Error(favsRes.error.message);
      if (notesRes.error) throw new Error(notesRes.error.message);
      if (stockRes.error) throw new Error(stockRes.error.message);

      // Discard stale snapshot if any mutation started while this pull was in flight.
      if (mutationEpoch !== startEpoch) {
        return false;
      }

      const db = await dbPromise;
      const remoteFavs = (favsRes.data ?? []) as RemoteFavoriteRow[];
      const remoteNotes = (notesRes.data ?? []) as RemoteNoteRow[];
      const remoteStock = (stockRes.data ?? []) as RemoteStockRow[];

      const tx = db.transaction(
        ["recipe_favorites", "recipe_notes", "household_stock"],
        "readwrite"
      );

      const favStore = tx.objectStore("recipe_favorites");
      const existingFavKeys = await favStore.index("by_household").getAllKeys(householdId);
      for (const key of existingFavKeys) await favStore.delete(key);
      for (const row of remoteFavs) {
        await favStore.put({
          householdId: row.household_id,
          recipeId: row.recipe_id,
          updatedAt: row.updated_at,
        });
      }

      const noteStore = tx.objectStore("recipe_notes");
      const existingNoteKeys = await noteStore.index("by_household").getAllKeys(householdId);
      for (const key of existingNoteKeys) await noteStore.delete(key);
      for (const row of remoteNotes) {
        await noteStore.put({
          householdId: row.household_id,
          recipeId: row.recipe_id,
          content: row.content,
          updatedAt: row.updated_at,
        });
      }

      const stockStore = tx.objectStore("household_stock");
      const existingStockKeys = await stockStore.index("by_household").getAllKeys(householdId);
      for (const key of existingStockKeys) await stockStore.delete(key);
      for (const row of remoteStock) {
        await stockStore.put({
          uid: row.uid,
          householdId: row.household_id,
          ingredientId: row.ingredient_id,
          name: row.name,
          qty: Number(row.qty),
          initialQty: row.initial_qty != null ? Number(row.initial_qty) : null,
          unit: row.unit,
          zone: row.zone,
          expiresAt: row.expires_at,
          imageUrl: row.image_url,
          addedAt: row.added_at,
          updatedAt: row.updated_at,
        });
      }

      await tx.done;
      return true;
    })().finally(() => {
      householdRefreshInFlight.delete(householdId);
    });

    householdRefreshInFlight.set(householdId, promise);
    return promise;
  }

  const recipes: RecipeRepository = {
    listRecipes: (householdId) => local.recipes.listRecipes(householdId),
    getRecipeBySlug: (householdId, slug) => local.recipes.getRecipeBySlug(householdId, slug),
    listIngredients: (householdId) => local.recipes.listIngredients(householdId),
    importDataPack: async () => {
      throw new Error("Import local désactivé en mode cloud-first.");
    },
    clearImportedPack: async () => {
      throw new Error("Suppression du catalogue désactivée en mode cloud-first.");
    },
  };

  const interactions: RecipeInteractionRepository = {
    listFavoriteIds: (householdId) => local.interactions.listFavoriteIds(householdId),
    async toggleFavorite(householdId: string, recipeId: string) {
      requireOnline();
      const favs = await local.interactions.listFavoriteIds(householdId);
      const nextActive = !favs.has(recipeId);
      await interactions.setFavorite(householdId, recipeId, nextActive);
      return nextActive;
    },
    async setFavorite(householdId: string, recipeId: string, active: boolean) {
      requireOnline();
      mutationEpoch += 1;
      if (active) {
        const { error } = await client.from("recipe_favorites").upsert(
          {
            household_id: householdId,
            recipe_id: recipeId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "household_id,recipe_id" }
        );
        if (error) throw new Error(error.message);
      } else {
        const { error } = await client
          .from("recipe_favorites")
          .delete()
          .eq("household_id", householdId)
          .eq("recipe_id", recipeId);
        if (error) throw new Error(error.message);
      }
      await local.interactions.setFavorite(householdId, recipeId, active);
    },
    getNote: (householdId, recipeId) => local.interactions.getNote(householdId, recipeId),
    async saveNote(householdId: string, recipeId: string, content: string) {
      requireOnline();
      mutationEpoch += 1;
      if (!content.trim()) {
        const { error } = await client
          .from("recipe_notes")
          .delete()
          .eq("household_id", householdId)
          .eq("recipe_id", recipeId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await client.from("recipe_notes").upsert(
          {
            household_id: householdId,
            recipe_id: recipeId,
            content,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "household_id,recipe_id" }
        );
        if (error) throw new Error(error.message);
      }
      await local.interactions.saveNote(householdId, recipeId, content);
    },
  };

  const stock: StockRepository = {
    listStock: (householdId) => local.stock.listStock(householdId),
    async addStockItem(householdId: string, input: AddStockInput) {
      requireOnline();
      mutationEpoch += 1;
      const existing = await local.stock.listStock(householdId);
      const trimmedName = input.name.trim();
      const normalizedUnit = input.unit.trim() || "pièce";
      const normalizedExp = input.expiresAt?.trim() || "";
      const qtyToAdd = Number(input.qty) > 0 ? Number(input.qty) : 1;
      const nowIso = new Date().toISOString();

      const mergeCandidate = existing.find((item) =>
        isSameStockMergeKey(item, {
          name: trimmedName,
          zone: input.zone,
          unit: normalizedUnit,
          expiresAt: normalizedExp,
        })
      );

      const nextItem: StockItem = mergeCandidate
        ? {
            ...mergeCandidate,
            qty: Number((mergeCandidate.qty + qtyToAdd).toFixed(2)),
            initialQty: Number(
              (
                (mergeCandidate.initialQty != null && mergeCandidate.initialQty > 0
                  ? mergeCandidate.initialQty
                  : mergeCandidate.qty) + qtyToAdd
              ).toFixed(2)
            ),
            imageUrl: mergeCandidate.imageUrl || input.imageUrl || "",
            ingredientId: mergeCandidate.ingredientId || input.ingredientId || "",
            updatedAt: nowIso,
          }
        : {
            uid: generateUid(),
            householdId,
            ingredientId: input.ingredientId || "",
            name: trimmedName,
            qty: Number(qtyToAdd.toFixed(2)),
            initialQty: Number(qtyToAdd.toFixed(2)),
            unit: normalizedUnit,
            zone: input.zone,
            expiresAt: normalizedExp,
            imageUrl: input.imageUrl || "",
            addedAt: toIsoDate(),
            updatedAt: nowIso,
          };

      const { error } = await client
        .from("household_stock")
        .upsert(toRemoteStockRow(nextItem), { onConflict: "household_id,uid" });
      if (error) throw new Error(error.message);

      const db = await dbPromise;
      await db.put("household_stock", nextItem);
      return nextItem;
    },
    async updateStockItem(householdId: string, uid: string, patch: UpdateStockInput) {
      requireOnline();
      mutationEpoch += 1;
      const db = await dbPromise;
      const current = await db.get("household_stock", [householdId, uid]);
      if (!current) return null;

      const nextQty = patch.qty !== undefined ? Number(patch.qty.toFixed(2)) : current.qty;
      if (nextQty <= 0) {
        const { error } = await client
          .from("household_stock")
          .delete()
          .eq("household_id", householdId)
          .eq("uid", uid);
        if (error) throw new Error(error.message);
        await local.stock.removeStockItem(householdId, uid);
        return null;
      }

      const nextUnit = patch.unit !== undefined ? patch.unit.trim() || current.unit : current.unit;
      const updated: StockItem = {
        ...current,
        qty: nextQty,
        initialQty: resolveNextInitialQty(current, nextQty, nextUnit),
        unit: nextUnit,
        zone: patch.zone ?? current.zone,
        expiresAt: patch.expiresAt !== undefined ? patch.expiresAt.trim() : current.expiresAt,
        updatedAt: new Date().toISOString(),
      };

      const { error } = await client
        .from("household_stock")
        .upsert(toRemoteStockRow(updated), { onConflict: "household_id,uid" });
      if (error) throw new Error(error.message);

      await db.put("household_stock", updated);
      return updated;
    },
    async removeStockItem(householdId: string, uid: string) {
      requireOnline();
      mutationEpoch += 1;
      const { error } = await client
        .from("household_stock")
        .delete()
        .eq("household_id", householdId)
        .eq("uid", uid);
      if (error) throw new Error(error.message);
      await local.stock.removeStockItem(householdId, uid);
    },
    async removeManyStockItems(householdId: string, uids: string[]) {
      if (uids.length === 0) return;
      requireOnline();
      mutationEpoch += 1;
      for (const uid of uids) {
        const { error } = await client
          .from("household_stock")
          .delete()
          .eq("household_id", householdId)
          .eq("uid", uid);
        if (error) throw new Error(error.message);
      }
      await local.stock.removeManyStockItems(householdId, uids);
    },
    async upsertStockItems(items: StockItem[]) {
      if (items.length === 0) return;
      requireOnline();
      mutationEpoch += 1;
      const { error } = await client
        .from("household_stock")
        .upsert(items.map(toRemoteStockRow), { onConflict: "household_id,uid" });
      if (error) throw new Error(error.message);
      await local.stock.upsertStockItems(items);
    },
  };

  return {
    households: {
      ensureDefaultHousehold: () => local.households.ensureDefaultHousehold(),
      listHouseholds: () => local.households.listHouseholds(),
      getHousehold: (householdId) => local.households.getHousehold(householdId),
    },
    recipes,
    interactions,
    stock,
    meta: local.meta,
    isCloudBacked: true,
    refreshCatalogIfNeeded,
    refreshHousehold: (householdId: string) =>
      refreshHousehold(householdId || DEFAULT_LOCAL_HOUSEHOLD.id),
    close: () => {
      local.close?.();
      void dbPromise.then((db) => db.close());
    },
  };
}
