import { describe, expect, it } from "vitest";
import type { HouseholdMember } from "../domain/models/household";
import type { Recipe } from "../domain/models/recipe";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
  hasExplicitCatalogFilter,
  INITIAL_FILTER_STATE,
  resolveEffectivePreferences,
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

  it("excludes recipes by ingredient across both constituents and additionalConstituents (accents and ligatures)", () => {
    const recipes: Recipe[] = [
      makeRecipe({
        id: "a",
        title: "Omelette aux fines herbes",
        constituents: [
          { id: "c1", name: "Œufs", quantityPerCover: 2, isOptional: false, imageUrl: "", unit: null },
        ],
        additionalConstituents: [
          { id: "a1", name: "Coriandre fraîche", quantityPerCover: 1, isOptional: false, imageUrl: "", unit: null },
        ],
      }),
      makeRecipe({
        id: "b",
        title: "Riz sauté aux légumes",
        constituents: [
          { id: "c2", name: "Riz basmati", quantityPerCover: 80, isOptional: false, imageUrl: "", unit: null },
        ],
        additionalConstituents: [
          { id: "a2", name: "Huile de sésame", quantityPerCover: 1, isOptional: false, imageUrl: "", unit: null },
        ],
      }),
    ];

    // Match ligature "oeuf" against "Œufs"
    const noEggs = filterAndSortRecipes(
      recipes,
      { ...INITIAL_FILTER_STATE, excludedIngredients: ["oeuf"] },
      new Set()
    );
    expect(noEggs.map((r) => r.id)).toEqual(["b"]);

    // Match hidden seasoning in additionalConstituents with accent insensitivity
    const noSesame = filterAndSortRecipes(
      recipes,
      { ...INITIAL_FILTER_STATE, excludedIngredients: ["sesame"] },
      new Set()
    );
    expect(noSesame.map((r) => r.id)).toEqual(["a"]);

    // Match via preferencesContext activeExcludedIngredients
    const noCoriander = filterAndSortRecipes(recipes, INITIAL_FILTER_STATE, new Set(), {
      activeExcludedIngredients: ["Coriandre"],
    });
    expect(noCoriander.map((r) => r.id)).toEqual(["b"]);
  });

  it("applies household excluded utensils automatically and never counts them in advanced filter badge", () => {
    const recipes: Recipe[] = [
      makeRecipe({ id: "oven", utensils: ["Four", "Plat à gratin"] }),
      makeRecipe({ id: "pan", utensils: ["Poêle"] }),
      makeRecipe({ id: "none", utensils: [] }),
    ];

    const filtered = filterAndSortRecipes(recipes, INITIAL_FILTER_STATE, new Set(), {
      householdExcludedUtensils: ["four"],
    });
    expect(filtered.map((r) => r.id)).toEqual(["pan", "none"]);

    expect(countActiveAdvancedFilters(INITIAL_FILTER_STATE)).toBe(0);
  });

  it("resolves auto-active personal tastes, cancelation, and multi-member union", () => {
    const members: HouseholdMember[] = [
      {
        householdId: "h1",
        userId: "u-me",
        role: "owner",
        joinedAt: "2026-01-01T00:00:00Z",
        firstName: "Camille",
        dietHabits: ["vegetarian"],
        excludedIngredients: ["coriandre"],
      },
      {
        householdId: "h1",
        userId: "u-alex",
        role: "member",
        joinedAt: "2026-01-02T00:00:00Z",
        firstName: "Alex",
        dietHabits: ["glutenFree", "vegetarian"],
        excludedIngredients: ["Coriandre", "Arachide"],
      },
      {
        householdId: "h1",
        userId: "u-empty",
        role: "member",
        joinedAt: "2026-01-03T00:00:00Z",
        firstName: "Sacha",
        dietHabits: [],
        excludedIngredients: [],
      },
    ];

    // Auto-active my tastes + Alex selected
    const activeBoth = resolveEffectivePreferences({
      myTastes: { dietHabits: ["vegetarian"], excludedIngredients: ["coriandre"] },
      ignoreMyTastes: false,
      householdMembers: members,
      selectedMemberIds: ["u-alex"],
      householdExcludedUtensils: ["four"],
      currentUserId: "u-me",
    });

    expect(activeBoth.hasMyTastesConfigured).toBe(true);
    expect(activeBoth.myTastesActive).toBe(true);
    expect(activeBoth.otherMembersWithTastes.map((m) => m.userId)).toEqual(["u-alex"]);
    expect(activeBoth.activeHabits).toEqual(["vegetarian", "glutenFree"]);
    expect(activeBoth.activeExcludedIngredients).toEqual(["coriandre", "Arachide"]);
    expect(activeBoth.householdExcludedUtensils).toEqual(["four"]);

    // Canceling my tastes keeps Alex and household equipment active
    const ignoredMine = resolveEffectivePreferences({
      myTastes: { dietHabits: ["vegetarian"], excludedIngredients: ["coriandre"] },
      ignoreMyTastes: true,
      householdMembers: members,
      selectedMemberIds: ["u-alex"],
      householdExcludedUtensils: ["four"],
      currentUserId: "u-me",
    });

    expect(ignoredMine.myTastesActive).toBe(false);
    expect(ignoredMine.activeHabits).toEqual(["glutenFree", "vegetarian"]);
    expect(ignoredMine.activeExcludedIngredients).toEqual(["Coriandre", "Arachide"]);
    expect(ignoredMine.householdExcludedUtensils).toEqual(["four"]);

    // Filter recipes using combined preferences + manual habits
    const res = filterAndSortRecipes(SAMPLE_RECIPES, INITIAL_FILTER_STATE, new Set(), {
      activeHabits: activeBoth.activeHabits,
      activeExcludedIngredients: activeBoth.activeExcludedIngredients,
      householdExcludedUtensils: activeBoth.householdExcludedUtensils,
    });
    expect(res.map((r) => r.id)).toEqual(["2"]);

    expect(
      countActiveAdvancedFilters(
        {
          ...INITIAL_FILTER_STATE,
          excludedIngredients: ["saumon"],
          selectedMemberIds: ["u-alex"],
        },
        { myTastesActive: true, activeSelectedMemberCount: 1 }
      )
    ).toBe(3);
  });

  it("filters by dishTypes and theme, counts them, and detects explicit catalog filters", () => {
    const recipes: Recipe[] = [
      makeRecipe({ id: "plat-quick", title: "Pâtes express", totalTime: 15, priceLevel: 1 }),
      makeRecipe({ id: "entree-slow", title: "Velouté de potimarron", totalTime: 35, priceLevel: 1 }),
      makeRecipe({ id: "dessert-1", title: "Tiramisu classique", totalTime: 20, priceLevel: 2 }),
    ];

    const onlyEntree = filterAndSortRecipes(
      recipes,
      { ...INITIAL_FILTER_STATE, dishTypes: ["entree"] },
      new Set()
    );
    expect(onlyEntree.map((r) => r.id)).toEqual(["entree-slow"]);

    const onlyQuickTheme = filterAndSortRecipes(
      recipes,
      { ...INITIAL_FILTER_STATE, theme: "quick" },
      new Set()
    );
    expect(onlyQuickTheme.map((r) => r.id)).toEqual(["plat-quick"]);

    expect(
      countActiveAdvancedFilters({
        ...INITIAL_FILTER_STATE,
        dishTypes: ["entree", "plat"],
        theme: "quick",
      })
    ).toBe(3);

    expect(hasExplicitCatalogFilter(INITIAL_FILTER_STATE)).toBe(false);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, ignoreMyTastes: true })).toBe(false);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, selectedMemberIds: ["u-alex"] })).toBe(false);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, selectedHabits: ["vegetarian"] })).toBe(false);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, dishTypes: ["dessert"] })).toBe(true);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, theme: "protein" })).toBe(true);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, quickFilter: "favs" })).toBe(true);
    expect(hasExplicitCatalogFilter({ ...INITIAL_FILTER_STATE, sortBy: "rating" })).toBe(true);
  });
});
