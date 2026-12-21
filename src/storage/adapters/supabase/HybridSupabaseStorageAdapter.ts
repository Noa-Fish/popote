import type { SupabaseClient } from "@supabase/supabase-js";
import type { PopoteDataPack } from "../../../domain/models/dataPack";
import {
  DEFAULT_LOCAL_HOUSEHOLD,
  SHARED_CATALOG_HOUSEHOLD_ID,
  type Household,
} from "../../../domain/models/household";
import type { RawIngredient } from "../../../domain/models/ingredient";
import type { Recipe } from "../../../domain/models/recipe";
import type {
  AddStockInput,
  StockItem,
  StockZone,
  UpdateStockInput,
} from "../../../domain/models/stock";
import type {
  HouseholdRepository,
  RecipeInteractionRepository,
  RecipeRepository,
  StockRepository,
  StorageAdapter,
  SyncStatus,
} from "../../contracts";
import {
  openPopoteDb,
  type PopoteDatabase,
  type SyncEntity,
  type SyncOperation,
  type SyncQueueRecord,
} from "../indexeddb/db";
import { createIndexedDbStorageAdapter } from "../indexeddb/IndexedDbStorageAdapter";

export interface HybridSupabaseAdapterOptions {
  client: SupabaseClient;
  dbName?: string;
  householdId?: string;
  isOnline?: () => boolean;
  onRemotePulled?: () => void;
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
  unit: string;
  zone: StockZone;
  expires_at: string;
  image_url: string;
  added_at: string;
  updated_at: string;
}

const CHUNK_SIZE = 100;

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function defaultIsOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export function createHybridSupabaseStorageAdapter(
  options: HybridSupabaseAdapterOptions
): StorageAdapter {
  const {
    client,
    dbName = "popote_db",
    householdId: defaultHouseholdId = DEFAULT_LOCAL_HOUSEHOLD.id,
    isOnline = defaultIsOnline,
    onRemotePulled,
  } = options;

  const local = createIndexedDbStorageAdapter(dbName);
  const dbPromise: Promise<PopoteDatabase> = openPopoteDb(dbName);
  const listeners = new Set<(status: SyncStatus) => void>();

  let closed = false;
  let activeHouseholdId = defaultHouseholdId;
  let syncInFlight: Promise<void> | null = null;
  let mutationEpoch = 0;
  let resyncRequested = false;
  let catalogPulled = false;
  let status: SyncStatus = {
    mode: "hybrid",
    state: isOnline() ? "synced" : "offline",
    pendingCount: 0,
    lastSyncedAt: null,
    lastError: null,
  };

  function emitStatus(next: Partial<SyncStatus>) {
    status = { ...status, ...next };
    for (const listener of listeners) {
      listener(status);
    }
  }

  async function refreshPendingCount(): Promise<number> {
    const db = await dbPromise;
    const count = await db.count("sync_queue");
    if (count !== status.pendingCount) {
      emitStatus({
        pendingCount: count,
        state:
          status.state === "syncing"
            ? "syncing"
            : !isOnline()
              ? "offline"
              : count > 0
                ? "pending"
                : status.lastError
                  ? "error"
                  : "synced",
      });
    }
    return count;
  }

  async function enqueue(
    entity: SyncEntity,
    op: SyncOperation,
    householdId: string,
    recordKey: string,
    payload: unknown
  ): Promise<void> {
    mutationEpoch += 1;
    if (entity === "household_recipes") {
      catalogPulled = false;
    }
    const db = await dbPromise;
    await db.add("sync_queue", {
      entity,
      op,
      householdId,
      recordKey,
      payload,
      createdAt: new Date().toISOString(),
    });
    const count = await db.count("sync_queue");
    emitStatus({
      pendingCount: count,
      state: isOnline() ? "pending" : "offline",
    });
    scheduleSync();
  }

  async function pushRecord(record: SyncQueueRecord): Promise<void> {
    const { entity, op, householdId, recordKey, payload } = record;

    if (entity === "household_stock") {
      if (op === "delete") {
        const { error } = await client
          .from("household_stock")
          .delete()
          .eq("household_id", householdId)
          .eq("uid", recordKey);
        if (error) throw new Error(error.message);
        return;
      }
      if (op === "upsert") {
        const item = payload as StockItem;
        const { error } = await client.from("household_stock").upsert(
          {
            household_id: item.householdId,
            uid: item.uid,
            ingredient_id: item.ingredientId,
            name: item.name,
            qty: item.qty,
            unit: item.unit,
            zone: item.zone,
            expires_at: item.expiresAt,
            image_url: item.imageUrl,
            added_at: item.addedAt,
            updated_at: item.updatedAt || new Date().toISOString(),
          },
          { onConflict: "household_id,uid" }
        );
        if (error) throw new Error(error.message);
        return;
      }
    }

    if (entity === "recipe_favorites") {
      if (op === "delete") {
        const { error } = await client
          .from("recipe_favorites")
          .delete()
          .eq("household_id", householdId)
          .eq("recipe_id", recordKey);
        if (error) throw new Error(error.message);
        return;
      }
      if (op === "upsert") {
        const fav = payload as { recipeId: string; updatedAt: string };
        const { error } = await client.from("recipe_favorites").upsert(
          {
            household_id: householdId,
            recipe_id: fav.recipeId,
            updated_at: fav.updatedAt,
          },
          { onConflict: "household_id,recipe_id" }
        );
        if (error) throw new Error(error.message);
        return;
      }
    }

    if (entity === "recipe_notes") {
      if (op === "delete") {
        const { error } = await client
          .from("recipe_notes")
          .delete()
          .eq("household_id", householdId)
          .eq("recipe_id", recordKey);
        if (error) throw new Error(error.message);
        return;
      }
      if (op === "upsert") {
        const note = payload as { recipeId: string; content: string; updatedAt: string };
        const { error } = await client.from("recipe_notes").upsert(
          {
            household_id: householdId,
            recipe_id: note.recipeId,
            content: note.content,
            updated_at: note.updatedAt,
          },
          { onConflict: "household_id,recipe_id" }
        );
        if (error) throw new Error(error.message);
        return;
      }
    }

    if (entity === "household_recipes" && op === "clear_pack") {
      const { error: recipeErr } = await client
        .from("household_recipes")
        .delete()
        .eq("household_id", householdId);
      if (recipeErr) throw new Error(recipeErr.message);

      const { error: ingErr } = await client
        .from("household_ingredients")
        .delete()
        .eq("household_id", householdId);
      if (ingErr) throw new Error(ingErr.message);
      return;
    }

    if (entity === "household_recipes" && op === "replace_pack") {
      const pack = payload as { recipes: Recipe[]; ingredients: RawIngredient[] };

      const { error: delRecipeErr } = await client
        .from("household_recipes")
        .delete()
        .eq("household_id", householdId);
      if (delRecipeErr) throw new Error(delRecipeErr.message);

      const { error: delIngErr } = await client
        .from("household_ingredients")
        .delete()
        .eq("household_id", householdId);
      if (delIngErr) throw new Error(delIngErr.message);

      const nowIso = new Date().toISOString();
      const recipeRows = pack.recipes.map((recipe, idx) => ({
        household_id: householdId,
        id: recipe.id,
        slug: recipe.slug,
        sort_order: idx,
        payload: recipe,
        updated_at: nowIso,
      }));
      for (const batch of chunkArray(recipeRows, CHUNK_SIZE)) {
        const { error } = await client
          .from("household_recipes")
          .upsert(batch, { onConflict: "household_id,id" });
        if (error) throw new Error(error.message);
      }

      const ingRows = pack.ingredients.map((ingredient) => ({
        household_id: householdId,
        id: ingredient.id,
        payload: ingredient,
        updated_at: nowIso,
      }));
      for (const batch of chunkArray(ingRows, CHUNK_SIZE)) {
        const { error } = await client
          .from("household_ingredients")
          .upsert(batch, { onConflict: "household_id,id" });
        if (error) throw new Error(error.message);
      }
    }
  }

  async function flushQueue(): Promise<boolean> {
    const db = await dbPromise;
    const queue = await db.getAll("sync_queue");
    queue.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));

    for (const record of queue) {
      await pushRecord(record);
      if (record.id !== undefined) {
        await db.delete("sync_queue", record.id);
      }
      const remaining = await db.count("sync_queue");
      emitStatus({ pendingCount: remaining });
    }

    const remaining = await db.count("sync_queue");
    return remaining === 0;
  }

  async function fetchAllPages<T>(
    buildQuery: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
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

  async function pullHousehold(
    householdId: string,
    expectedEpoch: number,
    includeCatalog: boolean
  ): Promise<boolean> {
    const catalogHouseholdId = SHARED_CATALOG_HOUSEHOLD_ID;
    const [remoteRecipes, remoteIngredients, favsRes, notesRes, stockRes] = await Promise.all([
      includeCatalog
        ? fetchAllPages<RemoteRecipeRow>((from, to) =>
            client
              .from("household_recipes")
              .select("household_id,id,slug,sort_order,payload,updated_at")
              .eq("household_id", catalogHouseholdId)
              .order("sort_order", { ascending: true })
              .range(from, to)
          )
        : Promise.resolve<RemoteRecipeRow[]>([]),
      includeCatalog
        ? fetchAllPages<RemoteIngredientRow>((from, to) =>
            client
              .from("household_ingredients")
              .select("household_id,id,payload,updated_at")
              .eq("household_id", catalogHouseholdId)
              .order("id", { ascending: true })
              .range(from, to)
          )
        : Promise.resolve<RemoteIngredientRow[]>([]),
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
          "household_id,uid,ingredient_id,name,qty,unit,zone,expires_at,image_url,added_at,updated_at"
        )
        .eq("household_id", householdId),
    ]);

    if (favsRes.error) throw new Error(favsRes.error.message);
    if (notesRes.error) throw new Error(notesRes.error.message);
    if (stockRes.error) throw new Error(stockRes.error.message);

    // Abort applying stale remote data if a local mutation or household switch happened mid-pull.
    if (closed || mutationEpoch !== expectedEpoch || activeHouseholdId !== householdId) {
      return false;
    }

    const db = await dbPromise;
    const remoteFavs = (favsRes.data ?? []) as RemoteFavoriteRow[];
    const remoteNotes = (notesRes.data ?? []) as RemoteNoteRow[];
    const remoteStock = (stockRes.data ?? []) as RemoteStockRow[];

    const tx = db.transaction(
      [
        "sync_queue",
        "household_recipes",
        "household_ingredients",
        "recipe_favorites",
        "recipe_notes",
        "household_stock",
      ],
      "readwrite"
    );

    const pendingInTx = await tx.objectStore("sync_queue").count();
    if (
      closed ||
      mutationEpoch !== expectedEpoch ||
      activeHouseholdId !== householdId ||
      pendingInTx > 0
    ) {
      await tx.done;
      return false;
    }

    if (includeCatalog && remoteRecipes.length > 0) {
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

    if (includeCatalog && remoteIngredients.length > 0) {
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
        unit: row.unit,
        zone: row.zone,
        expiresAt: row.expires_at,
        imageUrl: row.image_url,
        addedAt: row.added_at,
        updatedAt: row.updated_at,
      });
    }

    await tx.done;
    if (includeCatalog) {
      catalogPulled = true;
    }
    return true;
  }

  async function syncNow(): Promise<void> {
    if (closed) return;
    if (syncInFlight) {
      resyncRequested = true;
      return syncInFlight;
    }

    syncInFlight = (async () => {
      const pending = await refreshPendingCount();
      if (!isOnline()) {
        emitStatus({ state: "offline", pendingCount: pending });
        return;
      }

      emitStatus({ state: "syncing", lastError: null });
      let didApplyPull = false;
      try {
        let iterations = 0;
        do {
          resyncRequested = false;
          iterations += 1;
          const queueEmpty = await flushQueue();
          if (queueEmpty) {
            const epochBeforePull = mutationEpoch;
            const targetHouseholdId = activeHouseholdId;
            const applied = await pullHousehold(targetHouseholdId, epochBeforePull, !catalogPulled);
            if (applied) {
              didApplyPull = true;
              onRemotePulled?.();
            } else if (!closed && isOnline()) {
              resyncRequested = true;
            }
          }
        } while (!closed && isOnline() && resyncRequested && iterations < 10);

        const finalPending = await refreshPendingCount();
        emitStatus({
          pendingCount: finalPending,
          state: finalPending > 0 ? "pending" : "synced",
          lastSyncedAt: didApplyPull ? new Date().toISOString() : status.lastSyncedAt,
          lastError: null,
        });
      } catch (err) {
        const remaining = await refreshPendingCount();
        const message = err instanceof Error ? err.message : "Erreur de synchronisation";
        emitStatus({
          pendingCount: remaining,
          state: isOnline() ? "error" : "offline",
          lastError: message,
        });
      } finally {
        syncInFlight = null;
        if (resyncRequested && !closed && isOnline()) {
          void syncNow();
        }
      }
    })();

    return syncInFlight;
  }

  function scheduleSync() {
    if (closed || !isOnline()) return;
    void syncNow();
  }

  const handleOnline = () => {
    void syncNow();
  };

  const handleOffline = () => {
    void refreshPendingCount().then((pendingCount) => {
      emitStatus({ state: "offline", pendingCount });
    });
  };

  if (typeof window !== "undefined") {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
  }

  void refreshPendingCount();

  const households: HouseholdRepository = {
    async ensureDefaultHousehold(): Promise<Household> {
      const household = await local.households.ensureDefaultHousehold();
      scheduleSync();
      return household;
    },
    listHouseholds: () => local.households.listHouseholds(),
    getHousehold: (householdId) => local.households.getHousehold(householdId),
  };

  const recipes: RecipeRepository = {
    listRecipes: (householdId) => local.recipes.listRecipes(householdId),
    getRecipeBySlug: (householdId, slug) => local.recipes.getRecipeBySlug(householdId, slug),
    listIngredients: (householdId) => local.recipes.listIngredients(householdId),
    async importDataPack(householdId: string, pack: PopoteDataPack) {
      const counts = await local.recipes.importDataPack(householdId, pack);
      await enqueue("household_recipes", "replace_pack", householdId, "pack", {
        recipes: pack.recipes,
        ingredients: pack.ingredients,
      });
      return counts;
    },
    async clearImportedPack(householdId: string) {
      await local.recipes.clearImportedPack(householdId);
      await enqueue("household_recipes", "clear_pack", householdId, "pack", null);
    },
  };

  const interactions: RecipeInteractionRepository = {
    listFavoriteIds: (householdId) => local.interactions.listFavoriteIds(householdId),
    async toggleFavorite(householdId: string, recipeId: string) {
      const nowFav = await local.interactions.toggleFavorite(householdId, recipeId);
      await enqueue(
        "recipe_favorites",
        nowFav ? "upsert" : "delete",
        householdId,
        recipeId,
        nowFav ? { recipeId, updatedAt: new Date().toISOString() } : null
      );
      return nowFav;
    },
    async setFavorite(householdId: string, recipeId: string, active: boolean) {
      await local.interactions.setFavorite(householdId, recipeId, active);
      await enqueue(
        "recipe_favorites",
        active ? "upsert" : "delete",
        householdId,
        recipeId,
        active ? { recipeId, updatedAt: new Date().toISOString() } : null
      );
    },
    getNote: (householdId, recipeId) => local.interactions.getNote(householdId, recipeId),
    async saveNote(householdId: string, recipeId: string, content: string) {
      await local.interactions.saveNote(householdId, recipeId, content);
      const isEmpty = !content.trim();
      await enqueue(
        "recipe_notes",
        isEmpty ? "delete" : "upsert",
        householdId,
        recipeId,
        isEmpty ? null : { recipeId, content, updatedAt: new Date().toISOString() }
      );
    },
  };

  const stock: StockRepository = {
    listStock: (householdId) => local.stock.listStock(householdId),
    async addStockItem(householdId: string, input: AddStockInput) {
      const created = await local.stock.addStockItem(householdId, input);
      await enqueue("household_stock", "upsert", householdId, created.uid, created);
      return created;
    },
    async updateStockItem(householdId: string, uid: string, patch: UpdateStockInput) {
      const updated = await local.stock.updateStockItem(householdId, uid, patch);
      if (updated) {
        await enqueue("household_stock", "upsert", householdId, updated.uid, updated);
      } else {
        await enqueue("household_stock", "delete", householdId, uid, null);
      }
      return updated;
    },
    async removeStockItem(householdId: string, uid: string) {
      await local.stock.removeStockItem(householdId, uid);
      await enqueue("household_stock", "delete", householdId, uid, null);
    },
    async removeManyStockItems(householdId: string, uids: string[]) {
      if (uids.length === 0) return;
      await local.stock.removeManyStockItems(householdId, uids);
      for (const uid of uids) {
        await enqueue("household_stock", "delete", householdId, uid, null);
      }
    },
    async upsertStockItems(items: StockItem[]) {
      if (items.length === 0) return;
      await local.stock.upsertStockItems(items);
      for (const item of items) {
        await enqueue("household_stock", "upsert", item.householdId, item.uid, item);
      }
    },
  };

  return {
    households,
    recipes,
    interactions,
    stock,
    meta: local.meta,
    getSyncStatus: () => status,
    subscribeSyncStatus: (listener) => {
      listeners.add(listener);
      listener(status);
      return () => {
        listeners.delete(listener);
      };
    },
    syncNow,
    setActiveHouseholdId: (nextId: string) => {
      if (!nextId || nextId === activeHouseholdId) return;
      activeHouseholdId = nextId;
      resyncRequested = true;
      scheduleSync();
    },
    close: () => {
      if (closed) return;
      closed = true;
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
      listeners.clear();
      local.close?.();
      void dbPromise.then((db) => db.close());
    },
  };
}
