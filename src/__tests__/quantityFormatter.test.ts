import { describe, expect, it } from "vitest";
import type { RecipeConstituent } from "../domain/models/recipe";
import {
  formatDuration,
  formatIngredientQty,
  formatLikes,
  formatRating,
  formatUtensils,
} from "../domain/services/quantityFormatter";

const kgUnit = {
  name: "Kilogramme",
  abbreviations: [
    { minAmount: 0, maxAmount: 0.001, digits: 0, divisor: 1000000, inverse: false, label: "mg" },
    { minAmount: 0.001, maxAmount: 1, digits: 0, divisor: 1000, inverse: false, label: "g" },
    { minAmount: 1, maxAmount: null, digits: 1, divisor: 1, inverse: false, label: "kg" },
  ],
};

const literUnit = {
  name: "Litre",
  abbreviations: [
    { minAmount: 0, maxAmount: 0.01, digits: 0, divisor: 1000, inverse: false, label: "ml" },
    { minAmount: 0.01, maxAmount: 1, digits: 0, divisor: 100, inverse: false, label: "cl" },
    { minAmount: 1, maxAmount: null, digits: 2, divisor: 1, inverse: false, label: "L" },
  ],
};

describe("quantityFormatter", () => {
  it("scales mass units across mg, g, and kg thresholds with French decimal comma", () => {
    const saffron: RecipeConstituent = {
      id: "1",
      name: "Safran",
      quantityPerCover: 0.0002,
      isOptional: false,
      imageUrl: "",
      unit: kgUnit,
    };
    expect(formatIngredientQty(saffron, 2)).toBe("400 mg");

    const pasta: RecipeConstituent = {
      id: "2",
      name: "Tagliatelles",
      quantityPerCover: 0.08,
      isOptional: false,
      imageUrl: "",
      unit: kgUnit,
    };
    expect(formatIngredientQty(pasta, 4)).toBe("320 g");
    expect(formatIngredientQty(pasta, 19)).toBe("1,5 kg");
  });

  it("scales volume units across ml, cl, and L", () => {
    const broth: RecipeConstituent = {
      id: "3",
      name: "Bouillon",
      quantityPerCover: 0.004,
      isOptional: false,
      imageUrl: "",
      unit: literUnit,
    };
    expect(formatIngredientQty(broth, 1)).toBe("4 ml");
    expect(formatIngredientQty(broth, 10)).toBe("4 cl");

    const milk: RecipeConstituent = {
      id: "4",
      name: "Lait",
      quantityPerCover: 0.25,
      isOptional: false,
      imageUrl: "",
      unit: literUnit,
    };
    expect(formatIngredientQty(milk, 6)).toBe("1,5 L");
  });

  it("formats inverse rules as fractions and falls back cleanly when abbreviations are absent", () => {
    const carrot: RecipeConstituent = {
      id: "5",
      name: "Carotte",
      quantityPerCover: 0.5,
      isOptional: false,
      imageUrl: "",
      unit: {
        name: "Pièce",
        abbreviations: [
          { minAmount: 0, maxAmount: 1, digits: 0, divisor: 1, inverse: true, label: " " },
          { minAmount: 1, maxAmount: null, digits: 1, divisor: 1, inverse: false, label: " " },
        ],
      },
    };
    expect(formatIngredientQty(carrot, 1)).toBe("1/2");
    expect(formatIngredientQty(carrot, 3)).toBe("1,5");

    const basil: RecipeConstituent = {
      id: "5b",
      name: "Basilic",
      quantityPerCover: 0.1,
      isOptional: false,
      imageUrl: "",
      unit: {
        name: "Bouquet",
        abbreviations: [
          { minAmount: 0, maxAmount: 1, digits: 0, divisor: 1, inverse: true, label: "bou." },
        ],
      },
    };
    expect(formatIngredientQty(basil, 1)).toBe("1/10 bou.");
    expect(formatIngredientQty(basil, 2)).toBe("1/5 bou.");
    expect(formatIngredientQty(basil, 5)).toBe("1/2 bou.");

    const plainIng: RecipeConstituent = {
      id: "6",
      name: "Œuf",
      quantityPerCover: 1.5,
      isOptional: false,
      imageUrl: "",
      unit: { name: "pièce", abbreviations: [] },
    };
    expect(formatIngredientQty(plainIng, 1)).toBe("1,5 pièce");
  });

  it("formats durations, ratings, likes, and utensils naturally", () => {
    expect(formatDuration(0)).toBe("—");
    expect(formatDuration(25)).toBe("25 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(75)).toBe("1 h 15 min");

    expect(formatRating(null)).toBe("—");
    expect(formatRating(-5)).toBe("—");
    expect(formatRating(4.6)).toBe("4,6");

    expect(formatLikes(0)).toBe("0");
    expect(formatLikes(850)).toBe("850");
    expect(formatLikes(94788)).toBe("94,8 k");

    expect(formatUtensils([])).toBe("");
    expect(formatUtensils(["Four"])).toBe("Four.");
    expect(formatUtensils(["Poêle", "Casserole", "Passoire"])).toBe(
      "Poêle, Casserole et Passoire."
    );
  });
});
