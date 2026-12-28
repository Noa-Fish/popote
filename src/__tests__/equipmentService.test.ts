import { describe, expect, it } from "vitest";
import type { Recipe } from "../domain/models/recipe";
import {
  extractConfigurableEquipment,
  isRecipeCompatibleWithEquipment,
  TRIVIAL_UTENSIL_KEYS,
} from "../domain/services/equipmentService";

function makeRecipe(id: string, utensils: string[]): Recipe {
  return {
    id,
    slug: id,
    title: `Recette ${id}`,
    description: "",
    author: null,
    backgroundColor: "",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 0,
    votesCount: 0,
    calories: null,
    nutritionalFacts: [],
    utensils,
    scores: [],
    rating: null,
    preparationTime: 5,
    cookingTime: 10,
    totalTime: 15,
    covers: 2,
    priceLevel: 1,
    priceLabel: "",
    eatingHabits: {},
    image: "",
    video: null,
    constituents: [],
    directions: [],
  };
}

describe("equipmentService", () => {
  it("filters out trivial utensils, deduplicates per recipe and across accents/case, and sorts by frequency", () => {
    const recipes: Recipe[] = [
      makeRecipe("1", ["Plaques de cuisson", "Casserole", "Four", "four", "Mixeur"]),
      makeRecipe("2", ["Poêle", "Passoire", "Économe", "Râpe", "Four", "Plat à gratin"]),
      makeRecipe("3", ["Fouet", "Papier cuisson", "Four", "Mixeur", "Moule à manqué"]),
      makeRecipe("4", ["Planche à découper", "Couteau", "Saladier", "Bol", "Cuillère", "mixeur"]),
    ];

    expect(TRIVIAL_UTENSIL_KEYS.has("casserole")).toBe(true);
    expect(TRIVIAL_UTENSIL_KEYS.has("poele")).toBe(true);
    expect(TRIVIAL_UTENSIL_KEYS.has("four")).toBe(false);

    const options = extractConfigurableEquipment(recipes);
    expect(options).toEqual([
      { key: "four", label: "Four", recipeCount: 3 },
      { key: "mixeur", label: "Mixeur", recipeCount: 3 },
      { key: "moule a manque", label: "Moule à manqué", recipeCount: 1 },
      { key: "plat a gratin", label: "Plat à gratin", recipeCount: 1 },
    ]);
  });

  it("treats recipes with empty utensils as always compatible", () => {
    const bare = makeRecipe("bare", []);
    expect(isRecipeCompatibleWithEquipment(bare, ["four", "mixeur"])).toBe(true);
  });

  it("excludes recipes matching any excluded utensil regardless of accents or casing", () => {
    const gratin = makeRecipe("gratin", ["Four", "Plat à gratin"]);
    const soup = makeRecipe("soup", ["Casserole", "Mixeur plongeant"]);

    expect(isRecipeCompatibleWithEquipment(gratin, [])).toBe(true);
    expect(isRecipeCompatibleWithEquipment(gratin, ["plat a gratin"])).toBe(false);
    expect(isRecipeCompatibleWithEquipment(gratin, ["FOUR"])).toBe(false);
    expect(isRecipeCompatibleWithEquipment(gratin, ["Mixeur"])).toBe(true);
    expect(isRecipeCompatibleWithEquipment(soup, ["mixeur plongeant"])).toBe(false);
    expect(isRecipeCompatibleWithEquipment(soup, ["mixeur"])).toBe(true);
  });
});
