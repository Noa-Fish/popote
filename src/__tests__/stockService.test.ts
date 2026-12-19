import { describe, expect, it } from "vitest";
import type { RecipeConstituent } from "../domain/models/recipe";
import type { StockItem } from "../domain/models/stock";
import {
  computeRecipeDeduction,
  filterStockItems,
  findMatchingStockItem,
  getExpiryInfo,
  parseLocalDate,
  sortStockByName,
} from "../domain/services/stockService";

function makeStockItem(overrides: Partial<StockItem>): StockItem {
  return {
    uid: "uid-1",
    householdId: "local-household",
    ingredientId: "",
    name: "Tomate",
    qty: 4,
    unit: "pièce",
    zone: "frigo",
    expiresAt: "",
    imageUrl: "",
    addedAt: "2026-12-10",
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...overrides,
  };
}

describe("stockService", () => {
  const refDate = new Date(2026, 11, 12); // 2026-12-12

  it("computes expiry levels and labels accurately", () => {
    expect(getExpiryInfo("", refDate)).toEqual({ level: "none", days: 999, label: "Sans DLC" });
    expect(getExpiryInfo("2026-12-10", refDate)).toEqual({
      level: "expired",
      days: -2,
      label: "Expiré (2 j)",
    });
    expect(getExpiryInfo("2026-12-12", refDate)).toEqual({
      level: "soon",
      days: 0,
      label: "Aujourd'hui",
    });
    expect(getExpiryInfo("2026-12-15", refDate)).toEqual({
      level: "soon",
      days: 3,
      label: "J-3",
    });
    expect(getExpiryInfo("2026-12-20", refDate)).toEqual({
      level: "ok",
      days: 8,
      label: "J-8",
    });
  });

  it("rejects invalid calendar dates like 2026-02-31", () => {
    expect(parseLocalDate("2026-02-31")).toBeNull();
    expect(getExpiryInfo("2026-02-31", refDate)).toEqual({
      level: "none",
      days: 999,
      label: "Sans DLC",
    });
  });

  it("sorts stock items alphabetically and filters by zone/query", () => {
    const items = [
      makeStockItem({ uid: "1", name: "Pâtes", zone: "placard", expiresAt: "" }),
      makeStockItem({ uid: "2", name: "Lait", zone: "frigo", expiresAt: "2026-12-14" }),
      makeStockItem({ uid: "3", name: "Yaourt", zone: "frigo", expiresAt: "2026-12-11" }),
      makeStockItem({ uid: "4", name: "Petits pois", zone: "congelateur", expiresAt: "2026-12-25" }),
    ];

    const sorted = sortStockByName(items);
    expect(sorted.map((i) => i.uid)).toEqual(["2", "1", "4", "3"]);

    expect(filterStockItems(sorted, { zone: "frigo", query: "" }).map((i) => i.uid)).toEqual([
      "2",
      "3",
    ]);
    expect(filterStockItems(sorted, { zone: "all", query: "pates" }).map((i) => i.uid)).toEqual([
      "1",
    ]);
  });

  it("matches constituents by ingredientId or normalized name and deducts with unit conversion", () => {
    const stock = [
      makeStockItem({ uid: "s1", ingredientId: "ing-pasta", name: "Pâtes", qty: 500, unit: "g" }),
      makeStockItem({ uid: "s2", name: "Crème fraîche", qty: 20, unit: "cl" }),
      makeStockItem({ uid: "s3", name: "Œuf", qty: 2, unit: "pièce" }),
    ];

    const constituents: RecipeConstituent[] = [
      {
        id: "ing-pasta",
        name: "Pâtes penne",
        quantityPerCover: 0.1, // 0.1 kg/pers => 100g/pers => 200g for 2 covers
        isOptional: false,
        imageUrl: "",
        unit: {
          name: "kg",
          abbreviations: [{ minAmount: 0, maxAmount: 1, digits: 0, divisor: 1000, inverse: false, label: "g" }],
        },
      },
      {
        id: "ing-egg",
        name: "Oeuf",
        quantityPerCover: 1,
        isOptional: false,
        imageUrl: "",
        unit: null,
      },
    ];

    expect(findMatchingStockItem(stock, constituents[0])?.uid).toBe("s1");
    expect(findMatchingStockItem(stock, constituents[1])?.uid).toBe("s3");

    const deduction = computeRecipeDeduction(stock, constituents, 2);
    expect(deduction.deductedNames).toEqual(["Pâtes penne", "Oeuf"]);
    expect(deduction.updatedItems).toHaveLength(1);
    expect(deduction.updatedItems[0].uid).toBe("s1");
    expect(deduction.updatedItems[0].qty).toBe(300);
    expect(deduction.removedUids).toEqual(["s3"]);
  });

  it("skips zero-quantity ingredients without removing stock", () => {
    const stock = [makeStockItem({ uid: "salt", name: "Sel", qty: 100, unit: "g" })];
    const constituents: RecipeConstituent[] = [
      {
        id: "ing-salt",
        name: "Sel",
        quantityPerCover: 0,
        isOptional: true,
        imageUrl: "",
        unit: null,
      },
    ];

    const deduction = computeRecipeDeduction(stock, constituents, 2);
    expect(deduction.deductedNames).toEqual([]);
    expect(deduction.updatedItems).toEqual([]);
    expect(deduction.removedUids).toEqual([]);
  });

  it("handles gram, kilogramme, gramme, and litre unit conversions accurately", () => {
    const stock = [
      makeStockItem({ uid: "rice", name: "Riz", qty: 500, unit: "g" }),
      makeStockItem({ uid: "flour", name: "Farine", qty: 1000, unit: "g" }),
      makeStockItem({ uid: "milk", name: "Lait", qty: 100, unit: "cl" }),
      makeStockItem({ uid: "sugar", name: "Sucre", qty: 2, unit: "kg" }),
    ];

    const constituents: RecipeConstituent[] = [
      {
        id: "",
        name: "Riz",
        quantityPerCover: 75, // gram -> 1:1 (150 g for 2 covers)
        isOptional: false,
        imageUrl: "",
        unit: { name: "gram", abbreviations: [] },
      },
      {
        id: "",
        name: "Farine",
        quantityPerCover: 0.2, // kilogramme -> x1000 (400 g for 2 covers)
        isOptional: false,
        imageUrl: "",
        unit: { name: "kilogramme", abbreviations: [] },
      },
      {
        id: "",
        name: "Lait",
        quantityPerCover: 0.25, // litre -> x100 in cl (50 cl for 2 covers)
        isOptional: false,
        imageUrl: "",
        unit: { name: "litre", abbreviations: [] },
      },
      {
        id: "",
        name: "Sucre",
        quantityPerCover: 250, // gramme -> /1000 in kg (0.5 kg for 2 covers)
        isOptional: false,
        imageUrl: "",
        unit: { name: "gramme", abbreviations: [] },
      },
    ];

    const deduction = computeRecipeDeduction(stock, constituents, 2);
    expect(deduction.removedUids).toEqual([]);
    expect(deduction.deductedNames).toEqual(["Riz", "Farine", "Lait", "Sucre"]);
    expect(Object.fromEntries(deduction.updatedItems.map((i) => [i.uid, i.qty]))).toEqual({
      rice: 350,
      flour: 600,
      milk: 50,
      sugar: 1.5,
    });
  });
});
