import { afterEach, describe, expect, it } from "vitest";
import { parsePopoteDataPack } from "../domain/models/dataPack";
import { DEFAULT_LOCAL_HOUSEHOLD } from "../domain/models/household";
import { createIndexedDbStorageAdapter } from "../storage/adapters/indexeddb/IndexedDbStorageAdapter";
import { migrateLegacyLocalStorage } from "../storage/migrations/migrateLegacyKeys";

const adaptersToClose: Array<{ close?: () => void }> = [];

function createTestAdapter(nameSuffix: string) {
  const adapter = createIndexedDbStorageAdapter(`popote_test_${nameSuffix}_${Math.random()}`);
  adaptersToClose.push(adapter);
  return adapter;
}

afterEach(() => {
  while (adaptersToClose.length > 0) {
    adaptersToClose.pop()?.close?.();
  }
  window.localStorage.clear();
});

describe("IndexedDbStorageAdapter & DataPack", () => {
  it("creates the default local household idempotently", async () => {
    const storage = createTestAdapter("household");
    const first = await storage.households.ensureDefaultHousehold();
    const second = await storage.households.ensureDefaultHousehold();

    expect(first.id).toBe(DEFAULT_LOCAL_HOUSEHOLD.id);
    expect(second.name).toBe("Ma Popote");
    expect((await storage.households.listHouseholds()).length).toBe(1);
  });

  it("parses PopoteDataPack and plain Recipe arrays and isolates households strictly", async () => {
    const storage = createTestAdapter("isolation");
    const householdA = "household-a";
    const householdB = "household-b";

    const packA = parsePopoteDataPack({
      format: "popote-data-pack",
      version: 1,
      exportedAt: "2026-12-12T00:00:00.000Z",
      recipes: [
        { id: "r-a", slug: "recette-a", title: "Recette Foyer A" },
        { id: "r-a2", slug: "recette-a2", title: "Deuxième Recette Foyer A" },
      ],
      ingredients: [{ id: "ing-1", name: "Tomate", imageUrl: "", isBasicIngredient: false }],
    });

    const packB = parsePopoteDataPack([
      { id: "r-b", slug: "recette-b", title: "Recette Foyer B" },
    ]);

    const importedA = await storage.recipes.importDataPack(householdA, packA);
    expect(importedA).toEqual({ recipes: 2, ingredients: 1 });
    await storage.recipes.importDataPack(householdB, packB);

    const listA = await storage.recipes.listRecipes(householdA);
    const listB = await storage.recipes.listRecipes(householdB);
    expect(listA.map((r) => r.slug)).toEqual(["recette-a", "recette-a2"]);
    expect(listB.map((r) => r.slug)).toEqual(["recette-b"]);

    expect(await storage.recipes.getRecipeBySlug(householdA, "recette-b")).toBeNull();
    expect((await storage.recipes.getRecipeBySlug(householdB, "recette-b"))?.title).toBe(
      "Recette Foyer B"
    );

    await storage.interactions.toggleFavorite(householdA, "r-a");
    await storage.interactions.saveNote(householdA, "r-a", "Ajouter plus de basilic");

    expect((await storage.interactions.listFavoriteIds(householdA)).has("r-a")).toBe(true);
    expect((await storage.interactions.listFavoriteIds(householdB)).has("r-a")).toBe(false);
    expect(await storage.interactions.getNote(householdA, "r-a")).toBe("Ajouter plus de basilic");
    expect(await storage.interactions.getNote(householdB, "r-a")).toBe("");

    await storage.recipes.clearImportedPack(householdA);
    expect(await storage.recipes.listRecipes(householdA)).toEqual([]);
    expect((await storage.recipes.listRecipes(householdB)).length).toBe(1);
  });

  it("migrates legacy prototype favorites, notes, and stock once into the default household", async () => {
    const storage = createTestAdapter("migration");
    const household = await storage.households.ensureDefaultHousehold();

    window.localStorage.setItem("jow_favs", JSON.stringify(["r1", "r2"]));
    window.localStorage.setItem("jow_notes", JSON.stringify({ r1: "Cuire 2 min de moins" }));
    window.localStorage.setItem(
      "jow_stock_v1",
      JSON.stringify([
        { id: "ing-1", name: "Tomate", qty: 3, unit: "pièce", zone: "frigo", expiresAt: "2026-12-18" },
      ])
    );

    await migrateLegacyLocalStorage(storage, household.id);

    const favs = await storage.interactions.listFavoriteIds(household.id);
    expect([...favs].sort()).toEqual(["r1", "r2"]);
    expect(await storage.interactions.getNote(household.id, "r1")).toBe("Cuire 2 min de moins");
    const stock = await storage.stock.listStock(household.id);
    expect(stock).toHaveLength(1);
    expect(stock[0].name).toBe("Tomate");
    expect(stock[0].qty).toBe(3);
    expect(window.localStorage.getItem("jow_favs")).toBeNull();
    expect(window.localStorage.getItem("jow_notes")).toBeNull();
    expect(window.localStorage.getItem("jow_stock_v1")).toBeNull();
  });

  it("persists, merges, updates, and removes stock items in IndexedDbStockRepo", async () => {
    const storage = createTestAdapter("stock");
    const household = await storage.households.ensureDefaultHousehold();

    const first = await storage.stock.addStockItem(household.id, {
      name: "Lait",
      qty: 1,
      unit: "L",
      zone: "frigo",
      expiresAt: "2026-12-20",
    });

    const merged = await storage.stock.addStockItem(household.id, {
      name: "lait",
      qty: 1.5,
      unit: "L",
      zone: "frigo",
      expiresAt: "2026-12-20",
    });

    expect(merged.uid).toBe(first.uid);
    expect(merged.qty).toBe(2.5);

    const updated = await storage.stock.updateStockItem(household.id, first.uid, {
      qty: 1,
      zone: "placard",
    });
    expect(updated?.qty).toBe(1);
    expect(updated?.zone).toBe("placard");

    await storage.stock.updateStockItem(household.id, first.uid, { qty: 0 });
    expect(await storage.stock.listStock(household.id)).toEqual([]);
  });

  it("manages custom storage zones (defaults, create, rename, reorder, delete with reassignment)", async () => {
    const storage = createTestAdapter("zones");
    const household = await storage.households.ensureDefaultHousehold();

    const defaults = await storage.zones.ensureDefaultZones(household.id);
    expect(defaults.map((z) => z.label)).toEqual(["Frigo", "Placard", "Congélateur"]);

    const cave = await storage.zones.createZone(household.id, "Cave");
    expect(cave.label).toBe("Cave");

    await storage.zones.renameZone(household.id, cave.id, "Cellier");
    const reordered = await storage.zones.reorderZones(household.id, [
      cave.id,
      "frigo",
      "placard",
      "congelateur",
    ]);
    expect(reordered.map((z) => z.label)).toEqual(["Cellier", "Frigo", "Placard", "Congélateur"]);

    await storage.stock.addStockItem(household.id, {
      name: "Confiture",
      qty: 2,
      unit: "pot",
      zone: cave.id,
    });

    await storage.zones.deleteZone(household.id, cave.id, "placard");
    const remainingZones = await storage.zones.listZones(household.id);
    expect(remainingZones.map((z) => z.id)).toEqual(["frigo", "placard", "congelateur"]);

    const stock = await storage.stock.listStock(household.id);
    expect(stock).toHaveLength(1);
    expect(stock[0].zone).toBe("placard");
  });
});
