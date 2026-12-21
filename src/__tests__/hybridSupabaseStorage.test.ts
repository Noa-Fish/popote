import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_LOCAL_HOUSEHOLD } from "../domain/models/household";
import { openPopoteDb } from "../storage/adapters/indexeddb/db";
import { createHybridSupabaseStorageAdapter } from "../storage/adapters/supabase/HybridSupabaseStorageAdapter";

interface MockTableStore {
  household_recipes: Record<string, unknown>[];
  household_ingredients: Record<string, unknown>[];
  recipe_favorites: Record<string, unknown>[];
  recipe_notes: Record<string, unknown>[];
  household_stock: Record<string, unknown>[];
}

function createMockSupabaseClient(options?: {
  failOnWrite?: boolean;
  onSelectDelay?: (table: keyof MockTableStore) => Promise<void>;
}) {
  const store: MockTableStore = {
    household_recipes: [],
    household_ingredients: [],
    recipe_favorites: [],
    recipe_notes: [],
    household_stock: [],
  };
  let failOnWrite = Boolean(options?.failOnWrite);

  const client = {
    from(table: keyof MockTableStore) {
      return {
        select() {
          let rows = [...store[table]];
          const chain = {
            eq(col: string, val: unknown) {
              rows = rows.filter((r) => r[col] === val);
              return chain;
            },
            order(col: string, opts?: { ascending?: boolean }) {
              rows.sort((a, b) => {
                const av = a[col];
                const bv = b[col];
                if (typeof av === "number" && typeof bv === "number") {
                  return opts?.ascending === false ? bv - av : av - bv;
                }
                const cmp = String(av ?? "").localeCompare(String(bv ?? ""));
                return opts?.ascending === false ? -cmp : cmp;
              });
              return chain;
            },
            range(from: number, to: number) {
              rows = rows.slice(from, to + 1);
              return Promise.resolve({ data: rows, error: null });
            },
            then(resolve: (value: { data: Record<string, unknown>[]; error: null }) => void) {
              const snapshot = [...rows];
              const delay = options?.onSelectDelay ? options.onSelectDelay(table) : Promise.resolve();
              return delay.then(() => ({ data: snapshot, error: null })).then(resolve);
            },
          };
          return chain;
        },
        upsert(payload: Record<string, unknown> | Record<string, unknown>[]) {
          if (failOnWrite) {
            return Promise.resolve({ error: { message: "Simulated network error" } });
          }
          const list = Array.isArray(payload) ? payload : [payload];
          for (const row of list) {
            const keyField =
              table === "household_stock"
                ? "uid"
                : table === "recipe_favorites" || table === "recipe_notes"
                  ? "recipe_id"
                  : "id";
            const idx = store[table].findIndex(
              (existing) =>
                existing.household_id === row.household_id &&
                existing[keyField] === row[keyField]
            );
            if (idx >= 0) {
              store[table][idx] = row;
            } else {
              store[table].push(row);
            }
          }
          return Promise.resolve({ error: null });
        },
        delete() {
          const filters: Array<[string, unknown]> = [];
          const chain = {
            eq(col: string, val: unknown) {
              filters.push([col, val]);
              return chain;
            },
            then(resolve: (value: { error: { message: string } | null }) => void) {
              if (failOnWrite) {
                return Promise.resolve({ error: { message: "Simulated network error" } }).then(
                  resolve
                );
              }
              store[table] = store[table].filter(
                (row) => !filters.every(([col, val]) => row[col] === val)
              );
              return Promise.resolve({ error: null }).then(resolve);
            },
          };
          return chain;
        },
      };
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    store,
    setFailOnWrite(next: boolean) {
      failOnWrite = next;
    },
  };
}

const adaptersToClose: Array<{ close?: () => void }> = [];

afterEach(() => {
  while (adaptersToClose.length > 0) {
    adaptersToClose.pop()?.close?.();
  }
});

describe("HybridSupabaseStorageAdapter (Offline-First)", () => {
  it("writes locally while offline, queues mutations, and syncs to Supabase when back online", async () => {
    const dbName = `popote_hybrid_test_${Math.random()}`;
    const mock = createMockSupabaseClient();
    let online = false;

    const adapter = createHybridSupabaseStorageAdapter({
      client: mock.client,
      dbName,
      isOnline: () => online,
    });
    adaptersToClose.push(adapter);

    const household = await adapter.households.ensureDefaultHousehold();
    expect(household.id).toBe(DEFAULT_LOCAL_HOUSEHOLD.id);

    const added = await adapter.stock.addStockItem(household.id, {
      name: "Beurre",
      qty: 250,
      unit: "g",
      zone: "frigo",
    });
    await adapter.interactions.setFavorite(household.id, "recette-1", true);
    await adapter.interactions.saveNote(household.id, "recette-1", "Très bon avec du sel");

    // Reads are instant from IndexedDB even offline
    const localStock = await adapter.stock.listStock(household.id);
    expect(localStock).toHaveLength(1);
    expect(localStock[0].uid).toBe(added.uid);
    expect(adapter.getSyncStatus?.().state).toBe("offline");
    expect(adapter.getSyncStatus?.().pendingCount).toBe(3);
    expect(mock.store.household_stock).toHaveLength(0);

    // Back online -> syncNow pushes all 3 mutations
    online = true;
    await adapter.syncNow?.();

    expect(adapter.getSyncStatus?.().state).toBe("synced");
    expect(adapter.getSyncStatus?.().pendingCount).toBe(0);
    expect(mock.store.household_stock).toHaveLength(1);
    expect(mock.store.recipe_favorites).toHaveLength(1);
    expect(mock.store.recipe_notes).toHaveLength(1);

    const db = await openPopoteDb(dbName);
    expect(await db.count("sync_queue")).toBe(0);
    db.close();
  });

  it("pulls remote household changes into IndexedDB when queue is empty", async () => {
    const dbName = `popote_hybrid_pull_${Math.random()}`;
    const mock = createMockSupabaseClient();
    mock.store.household_stock.push({
      household_id: DEFAULT_LOCAL_HOUSEHOLD.id,
      uid: "remote-1",
      ingredient_id: "ing-lait",
      name: "Lait",
      qty: 1,
      unit: "L",
      zone: "frigo",
      expires_at: "",
      image_url: "",
      added_at: "2026-12-12",
      updated_at: "2026-12-12T10:00:00.000Z",
    });

    const adapter = createHybridSupabaseStorageAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter);

    await adapter.syncNow?.();

    const stock = await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id);
    expect(stock).toHaveLength(1);
    expect(stock[0].name).toBe("Lait");
  });

  it("keeps pending mutations and does not overwrite local state when push fails", async () => {
    const dbName = `popote_hybrid_fail_${Math.random()}`;
    const mock = createMockSupabaseClient({ failOnWrite: true });
    mock.store.household_stock.push({
      household_id: DEFAULT_LOCAL_HOUSEHOLD.id,
      uid: "remote-only",
      ingredient_id: "",
      name: "Riz",
      qty: 500,
      unit: "g",
      zone: "placard",
      expires_at: "",
      image_url: "",
      added_at: "2026-12-12",
      updated_at: "2026-12-12T10:00:00.000Z",
    });

    const adapter = createHybridSupabaseStorageAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter);

    await adapter.stock.addStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, {
      name: "Pâtes",
      qty: 1,
      unit: "paquet",
      zone: "placard",
    });

    await adapter.syncNow?.();

    expect(adapter.getSyncStatus?.().state).toBe("error");
    expect(adapter.getSyncStatus?.().pendingCount).toBe(1);

    // Local item must still be intact (not overwritten by remote pull)
    const stock = await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id);
    expect(stock.map((s) => s.name)).toEqual(["Pâtes"]);
  });

  it("pulls shared read-only catalog while isolating favorites and stock per active household", async () => {
    const dbName = `popote_hybrid_multi_${Math.random()}`;
    const secondHouseholdId = "00000000-0000-4000-8000-000000000099";
    const mock = createMockSupabaseClient();

    mock.store.household_recipes.push({
      household_id: DEFAULT_LOCAL_HOUSEHOLD.id,
      id: "r-shared-1",
      slug: "pates-shared",
      sort_order: 0,
      payload: { id: "r-shared-1", slug: "pates-shared", title: "Pâtes partagées" },
      updated_at: "2026-12-20T10:00:00.000Z",
    });
    mock.store.recipe_favorites.push(
      {
        household_id: DEFAULT_LOCAL_HOUSEHOLD.id,
        recipe_id: "r-fav-h1",
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      {
        household_id: secondHouseholdId,
        recipe_id: "r-fav-h2",
        updated_at: "2026-12-20T10:00:00.000Z",
      }
    );

    const adapter = createHybridSupabaseStorageAdapter({
      client: mock.client,
      dbName,
      householdId: secondHouseholdId,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter);

    await adapter.syncNow?.();

    const catalog = await adapter.recipes.listRecipes(DEFAULT_LOCAL_HOUSEHOLD.id);
    expect(catalog.map((r) => r.id)).toEqual(["r-shared-1"]);

    const favsH2 = await adapter.interactions.listFavoriteIds(secondHouseholdId);
    expect([...favsH2]).toEqual(["r-fav-h2"]);
  });

  it("does not resurrect a stock item deleted while a remote pull is in flight", async () => {
    const dbName = `popote_hybrid_race_${Math.random()}`;
    let stockSelectCount = 0;
    let releaseFirstStockPull!: () => void;
    let notifyFirstStockPullStarted!: () => void;
    const firstStockPullStarted = new Promise<void>((resolve) => {
      notifyFirstStockPullStarted = resolve;
    });
    const firstStockPullGate = new Promise<void>((resolve) => {
      releaseFirstStockPull = resolve;
    });

    const mock = createMockSupabaseClient({
      onSelectDelay: (table) => {
        if (table === "household_stock" && stockSelectCount === 0) {
          stockSelectCount += 1;
          notifyFirstStockPullStarted();
          return firstStockPullGate;
        }
        return Promise.resolve();
      },
    });

    mock.store.household_stock.push({
      household_id: DEFAULT_LOCAL_HOUSEHOLD.id,
      uid: "stk-noix",
      ingredient_id: "",
      name: "Noix",
      qty: 1,
      unit: "paquet",
      zone: "placard",
      expires_at: "",
      image_url: "",
      added_at: "2026-12-21",
      updated_at: "2026-12-21T10:00:00.000Z",
    });

    const adapter = createHybridSupabaseStorageAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter);

    const firstSync = adapter.syncNow?.();
    await firstStockPullStarted;

    // Delete locally while the stale remote pull is still in flight
    await adapter.stock.removeStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, "stk-noix");

    // Release the stale pull response containing "Noix"
    releaseFirstStockPull();
    await firstSync;
    await adapter.syncNow?.();

    expect(await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id)).toEqual([]);
    expect(mock.store.household_stock).toEqual([]);

    const db = await openPopoteDb(dbName);
    expect(await db.count("sync_queue")).toBe(0);
    db.close();
  });
});
