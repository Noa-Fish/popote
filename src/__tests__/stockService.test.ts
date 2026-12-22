import { describe, expect, it } from "vitest";
import type { RecipeConstituent } from "../domain/models/recipe";
import type { StockItem } from "../domain/models/stock";
import {
  computeRecipeDeduction,
  filterStockItems,
  findMatchingStockItem,
  formatStockQty,
  getExpiryInfo,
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

  it("formats stock quantities with French pluralization from 2 upwards", () => {
    expect(formatStockQty(1, "pièce")).toBe("1 pièce");
    expect(formatStockQty(1.5, "pièce")).toBe("1,5 pièce");
    expect(formatStockQty(2, "pièce")).toBe("2 pièces");
    expect(formatStockQty(4, "paquet")).toBe("4 paquets");
    expect(formatStockQty(3, "tranche")).toBe("3 tranches");
    expect(formatStockQty(250, "g")).toBe("250 g");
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
});
