import { describe, expect, it } from "vitest";
import type { Recipe } from "../domain/models/recipe";
import {
  CONFIGURABLE_EQUIPMENT_KEYS,
  extractConfigurableEquipment,
  isRecipeCompatibleWithEquipment,
  PRIMARY_EQUIPMENT_KEYS,
  SECONDARY_EQUIPMENT_KEYS,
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
  it("keeps only curated primary and secondary equipment, groups robot cookers, deduplicates per recipe, and sorts by frequency", () => {
    const recipes: Recipe[] = [
      makeRecipe("1", ["Plaques de cuisson", "Casserole", "Four", "four", "Mixeur", "Cure-dent"]),
      makeRecipe("2", ["Poêle", "Passoire", "Four", "Plat à gratin", "Cookeo"]),
      makeRecipe("3", ["Fouet", "Four", "Mixeur", "Moule à manqué", "Air-fryer", "Thermomix"]),
      makeRecipe("4", ["Planche à découper", "Couteau", "mixeur", "Cook Expert", "Thermomix"]),
    ];

    expect(PRIMARY_EQUIPMENT_KEYS.has("plaques de cuisson")).toBe(true);
    expect(PRIMARY_EQUIPMENT_KEYS.has("robot cuiseur")).toBe(true);
    expect(PRIMARY_EQUIPMENT_KEYS.has("four")).toBe(true);
    expect(SECONDARY_EQUIPMENT_KEYS.has("plat a gratin")).toBe(true);
    expect(SECONDARY_EQUIPMENT_KEYS.has("batteur")).toBe(true);
    expect(CONFIGURABLE_EQUIPMENT_KEYS.has("casserole")).toBe(false);
    expect(CONFIGURABLE_EQUIPMENT_KEYS.has("cure-dent")).toBe(false);

    const options = extractConfigurableEquipment(recipes);
    expect(options).toEqual([
      { key: "four", label: "Four", recipeCount: 3 },
      { key: "mixeur", label: "Mixeur", recipeCount: 3 },
      { key: "robot cuiseur", label: "Robot cuiseur", recipeCount: 3 },
      { key: "air-fryer", label: "Air-fryer", recipeCount: 1 },
      { key: "moule a manque", label: "Moule à manqué", recipeCount: 1 },
      { key: "plaques de cuisson", label: "Plaques de cuisson", recipeCount: 1 },
      { key: "plat a gratin", label: "Plat à gratin", recipeCount: 1 },
    ]);

    expect(isRecipeCompatibleWithEquipment(recipes[1], ["robot cuiseur"])).toBe(false);
    expect(isRecipeCompatibleWithEquipment(recipes[2], ["robot cuiseur"])).toBe(false);
    expect(isRecipeCompatibleWithEquipment(recipes[3], ["robot cuiseur"])).toBe(false);
    expect(isRecipeCompatibleWithEquipment(recipes[0], ["robot cuiseur"])).toBe(true);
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
