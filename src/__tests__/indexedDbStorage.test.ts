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

  it("migrates legacy prototype favorites and notes once into the default household", async () => {
    const storage = createTestAdapter("migration");
    const household = await storage.households.ensureDefaultHousehold();

    window.localStorage.setItem("jow_favs", JSON.stringify(["r1", "r2"]));
    window.localStorage.setItem("jow_notes", JSON.stringify({ r1: "Cuire 2 min de moins" }));

    await migrateLegacyLocalStorage(storage, household.id);

    const favs = await storage.interactions.listFavoriteIds(household.id);
    expect([...favs].sort()).toEqual(["r1", "r2"]);
    expect(await storage.interactions.getNote(household.id, "r1")).toBe("Cuire 2 min de moins");
    expect(window.localStorage.getItem("jow_favs")).toBeNull();
    expect(window.localStorage.getItem("jow_notes")).toBeNull();
  });
});
