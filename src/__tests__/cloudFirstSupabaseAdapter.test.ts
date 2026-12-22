import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_LOCAL_HOUSEHOLD,
  SHARED_CATALOG_HOUSEHOLD_ID,
} from "../domain/models/household";
import { createCloudFirstSupabaseAdapter } from "../storage/adapters/supabase/CloudFirstSupabaseAdapter";

interface MockTableStore {
  household_recipes: Record<string, unknown>[];
  household_ingredients: Record<string, unknown>[];
  recipe_favorites: Record<string, unknown>[];
  recipe_notes: Record<string, unknown>[];
  household_stock: Record<string, unknown>[];
}

function createMockSupabaseClient(options?: {
  onSelectTable?: (table: keyof MockTableStore) => Promise<void> | void;
}) {
  const store: MockTableStore = {
    household_recipes: [],
    household_ingredients: [],
    recipe_favorites: [],
    recipe_notes: [],
    household_stock: [],
  };
  const catalogSelectCalls = { fullFetch: 0, fingerprintCheck: 0 };

  const client = {
    from(table: keyof MockTableStore) {
      return {
        select(cols?: string) {
          let rows = [...store[table]];
          let isFingerprint = false;
          if (table === "household_recipes" && cols === "updated_at") {
            catalogSelectCalls.fingerprintCheck += 1;
            isFingerprint = true;
          }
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
            limit(n: number) {
              rows = rows.slice(0, n);
              return Promise.resolve({ data: rows, error: null });
            },
            range(from: number, to: number) {
              if (table === "household_recipes" && !isFingerprint) {
                catalogSelectCalls.fullFetch += 1;
              }
              rows = rows.slice(from, to + 1);
              return Promise.resolve({ data: rows, error: null });
            },
            then(resolve: (value: { data: Record<string, unknown>[]; error: null }) => void) {
              const hook = options?.onSelectTable?.(table);
              if (hook) {
                return Promise.resolve(hook)
                  .then(() => ({ data: rows, error: null }))
                  .then(resolve);
              }
              return Promise.resolve({ data: rows, error: null }).then(resolve);
            },
          };
          return chain;
        },
        upsert(payload: Record<string, unknown> | Record<string, unknown>[]) {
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
            then(resolve: (value: { error: null }) => void) {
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
    catalogSelectCalls,
  };
}

const adaptersToClose: Array<{ close?: () => void }> = [];

afterEach(() => {
  localStorage.clear();
  while (adaptersToClose.length > 0) {
    adaptersToClose.pop()?.close?.();
  }
});

describe("CloudFirstSupabaseAdapter", () => {
  it("writes stock, favorites, and notes directly to Supabase and mirrors them in read cache", async () => {
    const dbName = `popote_cf_write_${Math.random()}`;
    const mock = createMockSupabaseClient();
    const adapter = createCloudFirstSupabaseAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter);

    const added = await adapter.stock.addStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, {
      name: "Beurre",
      qty: 250,
      unit: "g",
      zone: "frigo",
    });
    // Duplicate merges quantity cleanly
    const merged = await adapter.stock.addStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, {
      name: "Beurre",
      qty: 50,
      unit: "g",
      zone: "frigo",
    });
    expect(merged.uid).toBe(added.uid);
    expect(merged.qty).toBe(300);
    expect(merged.initialQty).toBe(300);
    expect(mock.store.household_stock).toHaveLength(1);
    expect(mock.store.household_stock[0].qty).toBe(300);
    expect(mock.store.household_stock[0].initial_qty).toBe(300);

    const decreased = await adapter.stock.updateStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, added.uid, {
      qty: 150,
    });
    expect(decreased?.qty).toBe(150);
    expect(decreased?.initialQty).toBe(300);
    expect(mock.store.household_stock[0].initial_qty).toBe(300);

    // Pull maps initial_qty back into StockItem.initialQty
    const pulled = await adapter.refreshHousehold!(DEFAULT_LOCAL_HOUSEHOLD.id);
    expect(pulled).toBe(true);
    expect((await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id))[0].initialQty).toBe(300);

    await adapter.interactions.setFavorite(DEFAULT_LOCAL_HOUSEHOLD.id, "rec-1", true);
    await adapter.interactions.saveNote(DEFAULT_LOCAL_HOUSEHOLD.id, "rec-1", "Parfait !");
    expect(mock.store.recipe_favorites).toHaveLength(1);
    expect(mock.store.recipe_notes).toHaveLength(1);

    await adapter.stock.removeStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, added.uid);
    expect(mock.store.household_stock).toHaveLength(0);
    expect(await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id)).toHaveLength(0);
  });

  it("never resurrects a deleted stock item when a stale refreshHousehold finishes late", async () => {
    const dbName = `popote_cf_race_${Math.random()}`;
    let releasePull!: () => void;
    const pullGate = new Promise<void>((resolve) => {
      releasePull = resolve;
    });

    const mock = createMockSupabaseClient({
      onSelectTable: (table) => (table === "household_stock" ? pullGate : undefined),
    });

    mock.store.household_stock.push({
      household_id: DEFAULT_LOCAL_HOUSEHOLD.id,
      uid: "stk-noix",
      ingredient_id: "",
      name: "Noix",
      qty: 1,
      initial_qty: 2,
      unit: "paquet",
      zone: "placard",
      expires_at: "",
      image_url: "",
      added_at: "2026-12-20",
      updated_at: "2026-12-20T10:00:00.000Z",
    });

    const adapter = createCloudFirstSupabaseAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter);

    // Seed local cache first via direct upsert
    await adapter.stock.upsertStockItems([
      {
        uid: "stk-noix",
        householdId: DEFAULT_LOCAL_HOUSEHOLD.id,
        ingredientId: "",
        name: "Noix",
        qty: 1,
        unit: "paquet",
        zone: "placard",
        expiresAt: "",
        imageUrl: "",
        addedAt: "2026-12-20",
        updatedAt: "2026-12-20T10:00:00.000Z",
      },
    ]);

    // Start pull (it sees Noix in mock store and pauses on pullGate)
    const refreshPromise = adapter.refreshHousehold!(DEFAULT_LOCAL_HOUSEHOLD.id);

    // User deletes Noix while refresh is still in flight
    await adapter.stock.removeStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, "stk-noix");

    // Stale refresh finally resolves
    releasePull();
    const applied = await refreshPromise;
    expect(applied).toBe(false);

    // Noix must NEVER come back
    expect(await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id)).toHaveLength(0);
    expect(mock.store.household_stock).toHaveLength(0);
  });

  it("blocks writes offline while keeping cached data readable", async () => {
    const dbName = `popote_cf_offline_${Math.random()}`;
    const mock = createMockSupabaseClient();
    let online = true;
    const adapter = createCloudFirstSupabaseAdapter({
      client: mock.client,
      dbName,
      isOnline: () => online,
    });
    adaptersToClose.push(adapter);

    await adapter.stock.addStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, {
      name: "Pâtes",
      qty: 1,
      unit: "paquet",
      zone: "placard",
    });

    online = false;

    await expect(
      adapter.stock.addStockItem(DEFAULT_LOCAL_HOUSEHOLD.id, {
        name: "Riz",
        qty: 1,
        unit: "paquet",
        zone: "placard",
      })
    ).rejects.toThrow(/hors ligne/i);

    await expect(
      adapter.interactions.setFavorite(DEFAULT_LOCAL_HOUSEHOLD.id, "r-1", true)
    ).rejects.toThrow(/hors ligne/i);

    // Cached reads still work offline
    const cached = await adapter.stock.listStock(DEFAULT_LOCAL_HOUSEHOLD.id);
    expect(cached.map((s) => s.name)).toEqual(["Pâtes"]);
  });

  it("skips re-downloading the recipe catalog when updated_at fingerprint is unchanged", async () => {
    const dbName = `popote_cf_catalog_${Math.random()}`;
    const mock = createMockSupabaseClient();
    mock.store.household_recipes.push({
      household_id: SHARED_CATALOG_HOUSEHOLD_ID,
      id: "r-1",
      slug: "pates-citron",
      sort_order: 0,
      payload: { id: "r-1", slug: "pates-citron", title: "Pâtes au citron" },
      updated_at: "2026-12-20T10:00:00.000Z",
    });

    const adapter1 = createCloudFirstSupabaseAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter1);

    expect(await adapter1.refreshCatalogIfNeeded!()).toBe(true);
    expect(mock.catalogSelectCalls.fullFetch).toBe(1);

    // Second adapter (simulating fresh session) sees same fingerprint -> skips full download
    const adapter2 = createCloudFirstSupabaseAdapter({
      client: mock.client,
      dbName,
      isOnline: () => true,
    });
    adaptersToClose.push(adapter2);

    expect(await adapter2.refreshCatalogIfNeeded!()).toBe(false);
    expect(mock.catalogSelectCalls.fullFetch).toBe(1);
    expect(await adapter2.recipes.listRecipes(SHARED_CATALOG_HOUSEHOLD_ID)).toHaveLength(1);
  });
});
