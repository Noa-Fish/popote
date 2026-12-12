import type { HabitKey, Recipe } from "../models/recipe";
import { normalizeText } from "./textNormalizer";

export const HABIT_LABELS: Record<HabitKey, string> = {
  vegetarian: "Végétarien",
  vegan: "Vegan",
  porkless: "Sans porc",
  glutenFree: "Sans gluten",
  dairyFree: "Sans lactose",
  pescatarian: "Pescétarien",
};

export type QuickFilterMode = "all" | "favs";
export type RecipeSortOption = "default" | "rating" | "time" | "likes";

export interface RecipeFilterState {
  quickFilter: QuickFilterMode;
  searchQuery: string;
  selectedIngredients: string[];
  selectedHabits: HabitKey[];
  maxTime: number | null;
  priceLevel: number | null;
  videoOnly: boolean;
  sortBy: RecipeSortOption;
}

export const INITIAL_FILTER_STATE: RecipeFilterState = {
  quickFilter: "all",
  searchQuery: "",
  selectedIngredients: [],
  selectedHabits: [],
  maxTime: null,
  priceLevel: null,
  videoOnly: false,
  sortBy: "default",
};

export function countActiveAdvancedFilters(filters: RecipeFilterState): number {
  return (
    filters.selectedIngredients.length +
    filters.selectedHabits.length +
    (filters.maxTime ? 1 : 0) +
    (filters.priceLevel ? 1 : 0) +
    (filters.videoOnly ? 1 : 0)
  );
}

export function filterAndSortRecipes(
  recipes: Recipe[],
  filters: RecipeFilterState,
  favoriteIds: Set<string>
): Recipe[] {
  const q = normalizeText(filters.searchQuery.trim());

  const filtered = recipes.filter((r) => {
    if (filters.quickFilter === "favs" && !favoriteIds.has(r.id)) return false;

    if (filters.selectedIngredients.length > 0) {
      const recipeIngs = (r.constituents || []).map((c) => normalizeText(c.name));
      const hasAll = filters.selectedIngredients.every((sel) => {
        const needle = normalizeText(sel);
        return recipeIngs.some((ri) => ri.includes(needle));
      });
      if (!hasAll) return false;
    }

    for (const h of filters.selectedHabits) {
      if (!r.eatingHabits?.[h]) return false;
    }

    if (filters.maxTime && r.totalTime > filters.maxTime) return false;
    if (filters.priceLevel && r.priceLevel !== filters.priceLevel) return false;
    if (filters.videoOnly && !r.video) return false;

    if (!q) return true;
    return (
      normalizeText(r.title).includes(q) || normalizeText(r.description).includes(q)
    );
  });

  if (filters.sortBy === "rating") {
    return [...filtered].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }
  if (filters.sortBy === "time") {
    return [...filtered].sort((a, b) => (a.totalTime || 999) - (b.totalTime || 999));
  }
  if (filters.sortBy === "likes") {
    return [...filtered].sort((a, b) => (b.likes || 0) - (a.likes || 0));
  }

  return filtered;
}
