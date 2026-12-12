import { describe, expect, it } from "vitest";
import type { Recipe } from "../domain/models/recipe";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
  INITIAL_FILTER_STATE,
} from "../domain/services/recipeFilter";

function makeRecipe(overrides: Partial<Recipe>): Recipe {
  return {
    id: "r1",
    slug: "r1",
    title: "Recette test",
    description: "",
    author: null,
    backgroundColor: "#14532d",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 100,
    votesCount: 10,
    calories: 400,
    nutritionalFacts: [],
    utensils: [],
    scores: [],
    rating: 4.5,
    preparationTime: 10,
    cookingTime: 15,
    totalTime: 25,
    covers: 2,
    priceLevel: 1,
    priceLabel: "",
    eatingHabits: {},
    image: "",
    video: null,
    constituents: [],
    directions: [],
    ...overrides,
  };
}

const SAMPLE_RECIPES: Recipe[] = [
  makeRecipe({
    id: "1",
    slug: "pates-creme-champignons",
    title: "Tagliatelles à la crème & champignons",
    description: "Un grand classique rapide aux champignons de Paris.",
    totalTime: 20,
    priceLevel: 1,
    rating: 4.8,
    likes: 12000,
    video: "/video1.mp4",
    eatingHabits: { vegetarian: true, porkless: true },
    constituents: [
      { id: "i1", name: "Pâtes", quantityPerCover: 100, isOptional: false, imageUrl: "", unit: null },
      { id: "i2", name: "Crème fraîche", quantityPerCover: 5, isOptional: false, imageUrl: "", unit: null },
      { id: "i3", name: "Champignon", quantityPerCover: 100, isOptional: false, imageUrl: "", unit: null },
    ],
  }),
  makeRecipe({
    id: "2",
    slug: "dahl-lentilles",
    title: "Dahl de lentilles corail",
    description: "Épicé et réconfortant au lait de coco.",
    totalTime: 35,
    priceLevel: 1,
    rating: 4.6,
    likes: 45000,
    video: null,
    eatingHabits: { vegetarian: true, vegan: true, glutenFree: true, dairyFree: true },
    constituents: [
      { id: "i4", name: "Lentilles corail", quantityPerCover: 80, isOptional: false, imageUrl: "", unit: null },
      { id: "i5", name: "Lait de coco", quantityPerCover: 10, isOptional: false, imageUrl: "", unit: null },
    ],
  }),
  makeRecipe({
    id: "3",
    slug: "saumon-epinards",
    title: "Saumon rôti & épinards",
    description: "Plat riche en oméga 3.",
    totalTime: 40,
    priceLevel: 3,
    rating: 4.9,
    likes: 8500,
    video: "/video3.mp4",
    eatingHabits: { pescatarian: true, glutenFree: true },
    constituents: [
      { id: "i6", name: "Saumon", quantityPerCover: 150, isOptional: false, imageUrl: "", unit: null },
      { id: "i7", name: "Épinards", quantityPerCover: 120, isOptional: false, imageUrl: "", unit: null },
    ],
  }),
];

describe("recipeFilter", () => {
  it("performs accent-insensitive search across title and description", () => {
    const res = filterAndSortRecipes(
      SAMPLE_RECIPES,
      { ...INITIAL_FILTER_STATE, searchQuery: "creme" },
      new Set()
    );
    expect(res.map((r) => r.id)).toEqual(["1"]);

    const descMatch = filterAndSortRecipes(
      SAMPLE_RECIPES,
      { ...INITIAL_FILTER_STATE, searchQuery: "recomfortant".replace("m", "n") },
      new Set()
    );
    expect(descMatch.map((r) => r.id)).toEqual(["2"]);
  });

  it("filters by favorites, multi-ingredients, habits, maxTime, price, and videoOnly", () => {
    const favs = new Set(["1", "3"]);
    const onlyFavs = filterAndSortRecipes(
      SAMPLE_RECIPES,
      { ...INITIAL_FILTER_STATE, quickFilter: "favs" },
      favs
    );
    expect(onlyFavs.map((r) => r.id)).toEqual(["1", "3"]);

    const combined = filterAndSortRecipes(
      SAMPLE_RECIPES,
      {
        ...INITIAL_FILTER_STATE,
        selectedIngredients: ["crème", "champignon"],
        selectedHabits: ["vegetarian"],
        maxTime: 20,
        priceLevel: 1,
        videoOnly: true,
      },
      favs
    );
    expect(combined.map((r) => r.id)).toEqual(["1"]);
    expect(
      countActiveAdvancedFilters({
        ...INITIAL_FILTER_STATE,
        selectedIngredients: ["crème", "champignon"],
        selectedHabits: ["vegetarian"],
        maxTime: 20,
        priceLevel: 1,
        videoOnly: true,
      })
    ).toBe(6);
  });

  it("sorts by rating, time, and likes", () => {
    const byRating = filterAndSortRecipes(
      SAMPLE_RECIPES,
      { ...INITIAL_FILTER_STATE, sortBy: "rating" },
      new Set()
    );
    expect(byRating.map((r) => r.id)).toEqual(["3", "1", "2"]);

    const byTime = filterAndSortRecipes(
      SAMPLE_RECIPES,
      { ...INITIAL_FILTER_STATE, sortBy: "time" },
      new Set()
    );
    expect(byTime.map((r) => r.id)).toEqual(["1", "2", "3"]);

    const byLikes = filterAndSortRecipes(
      SAMPLE_RECIPES,
      { ...INITIAL_FILTER_STATE, sortBy: "likes" },
      new Set()
    );
    expect(byLikes.map((r) => r.id)).toEqual(["2", "1", "3"]);
  });
});
