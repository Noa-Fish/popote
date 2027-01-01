import type { HouseholdMember } from "../models/household";
import type { UserTastes } from "../models/preferences";
import type { HabitKey, Recipe } from "../models/recipe";
import type { StockItem } from "../models/stock";
import { isRecipeCompatibleWithEquipment } from "./equipmentService";
import {
  buildStockIndex,
  classifyDishType,
  matchesTheme,
  scoreRecipeStockMatch,
  type DishType,
  type ThemeId,
} from "./recipeThemes";
import { normalizeText } from "./textNormalizer";

import type { WeatherSnapshot } from "./weatherService";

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
  excludedIngredients: string[];
  selectedHabits: HabitKey[];
  dishTypes: DishType[];
  theme: ThemeId | null;
  maxTime: number | null;
  priceLevel: number | null;
  videoOnly: boolean;
  ignoreMyTastes: boolean;
  selectedMemberIds: string[];
  sortBy: RecipeSortOption;
}

export interface FilterPreferencesContext {
  activeHabits?: readonly HabitKey[];
  activeExcludedIngredients?: readonly string[];
  householdExcludedUtensils?: readonly string[];
  householdName?: string | null;
  stockItems?: readonly StockItem[];
  weather?: WeatherSnapshot | null;
  favoriteIds?: ReadonlySet<string>;
  cookedRecipeIds?: readonly string[];
  viewedRecipeIds?: readonly string[];
  recentRecipeIds?: readonly string[];
  now?: Date;
}

export interface ResolveEffectivePreferencesInput {
  myTastes?: UserTastes | null;
  ignoreMyTastes: boolean;
  householdMembers?: readonly HouseholdMember[];
  selectedMemberIds: readonly string[];
  householdExcludedUtensils?: readonly string[];
  currentUserId?: string | null;
}

export interface EffectivePreferences {
  myTastesActive: boolean;
  hasMyTastesConfigured: boolean;
  otherMembersWithTastes: HouseholdMember[];
  activeHabits: HabitKey[];
  activeExcludedIngredients: string[];
  householdExcludedUtensils: string[];
}

export interface ActiveFilterCountOptions {
  myTastesActive?: boolean;
  activeSelectedMemberCount?: number;
}

export const INITIAL_FILTER_STATE: RecipeFilterState = {
  quickFilter: "all",
  searchQuery: "",
  selectedIngredients: [],
  excludedIngredients: [],
  selectedHabits: [],
  dishTypes: [],
  theme: null,
  maxTime: null,
  priceLevel: null,
  videoOnly: false,
  ignoreMyTastes: false,
  selectedMemberIds: [],
  sortBy: "default",
};

export function hasConfiguredTastes(
  tastes?: { dietHabits?: readonly HabitKey[]; excludedIngredients?: readonly string[] } | null
): boolean {
  if (!tastes) return false;
  return (tastes.dietHabits?.length ?? 0) > 0 || (tastes.excludedIngredients?.length ?? 0) > 0;
}

export function resolveEffectivePreferences(
  input: ResolveEffectivePreferencesInput
): EffectivePreferences {
  const myHabits = input.myTastes?.dietHabits ?? [];
  const myExclusions = input.myTastes?.excludedIngredients ?? [];
  const hasMyTastesConfigured = myHabits.length > 0 || myExclusions.length > 0;
  const myTastesActive = hasMyTastesConfigured && !input.ignoreMyTastes;

  const otherMembersWithTastes = (input.householdMembers ?? []).filter(
    (member) =>
      member.userId !== input.currentUserId &&
      hasConfiguredTastes({
        dietHabits: member.dietHabits,
        excludedIngredients: member.excludedIngredients,
      })
  );

  const habitSet = new Set<HabitKey>();
  const excludedMap = new Map<string, string>();

  const addSource = (
    habits?: readonly HabitKey[],
    exclusions?: readonly string[]
  ) => {
    for (const h of habits ?? []) {
      habitSet.add(h);
    }
    for (const raw of exclusions ?? []) {
      const trimmed = raw.trim();
      const key = normalizeText(trimmed);
      if (key && !excludedMap.has(key)) {
        excludedMap.set(key, trimmed);
      }
    }
  };

  if (myTastesActive) {
    addSource(myHabits, myExclusions);
  }

  if (input.selectedMemberIds.length > 0) {
    const selectedSet = new Set(input.selectedMemberIds);
    for (const member of otherMembersWithTastes) {
      if (selectedSet.has(member.userId)) {
        addSource(member.dietHabits, member.excludedIngredients);
      }
    }
  }

  const householdExcludedUtensils = (input.householdExcludedUtensils ?? [])
    .map((u) => u.trim())
    .filter(Boolean);

  return {
    myTastesActive,
    hasMyTastesConfigured,
    otherMembersWithTastes,
    activeHabits: [...habitSet],
    activeExcludedIngredients: [...excludedMap.values()],
    householdExcludedUtensils,
  };
}

export function countActiveAdvancedFilters(
  filters: RecipeFilterState,
  options?: ActiveFilterCountOptions
): number {
  const memberCount =
    options?.activeSelectedMemberCount !== undefined
      ? options.activeSelectedMemberCount
      : filters.selectedMemberIds.length;

  return (
    filters.selectedIngredients.length +
    filters.excludedIngredients.length +
    filters.selectedHabits.length +
    filters.dishTypes.length +
    (filters.theme ? 1 : 0) +
    (filters.maxTime ? 1 : 0) +
    (filters.priceLevel ? 1 : 0) +
    (filters.videoOnly ? 1 : 0) +
    (options?.myTastesActive ? 1 : 0) +
    memberCount
  );
}

export function hasExplicitCatalogFilter(filters: RecipeFilterState): boolean {
  return (
    filters.quickFilter !== "all" ||
    filters.sortBy !== "default" ||
    filters.maxTime !== null ||
    filters.priceLevel !== null ||
    filters.videoOnly ||
    filters.selectedIngredients.length > 0 ||
    filters.excludedIngredients.length > 0 ||
    filters.dishTypes.length > 0 ||
    filters.theme !== null
  );
}

export function filterAndSortRecipes(
  recipes: Recipe[],
  filters: RecipeFilterState,
  favoriteIds: Set<string>,
  preferencesContext?: FilterPreferencesContext
): Recipe[] {
  const q = normalizeText(filters.searchQuery.trim());
  const selectedNeedles = filters.selectedIngredients
    .map((sel) => normalizeText(sel.trim()))
    .filter(Boolean);

  const excludedNeedleSet = new Set<string>();
  for (const raw of filters.excludedIngredients) {
    const n = normalizeText(raw.trim());
    if (n) excludedNeedleSet.add(n);
  }
  for (const raw of preferencesContext?.activeExcludedIngredients ?? []) {
    const n = normalizeText(raw.trim());
    if (n) excludedNeedleSet.add(n);
  }
  const excludedNeedles = [...excludedNeedleSet];

  const habitSet = new Set<HabitKey>(filters.selectedHabits);
  for (const h of preferencesContext?.activeHabits ?? []) {
    habitSet.add(h);
  }
  const requiredHabits = [...habitSet];

  const householdExcludedUtensils = preferencesContext?.householdExcludedUtensils ?? [];
  const fridgeStockIndex =
    filters.theme === "fridge"
      ? buildStockIndex(preferencesContext?.stockItems)
      : undefined;

  const filtered = recipes.filter((r) => {
    if (filters.quickFilter === "favs" && !favoriteIds.has(r.id)) return false;

    if (selectedNeedles.length > 0) {
      const recipeIngs = (r.constituents || []).map((c) => normalizeText(c.name));
      const hasAll = selectedNeedles.every((needle) =>
        recipeIngs.some((ri) => ri.includes(needle))
      );
      if (!hasAll) return false;
    }

    if (excludedNeedles.length > 0) {
      const allConstituents = [
        ...(r.constituents || []),
        ...(r.additionalConstituents || []),
      ];
      const hasExcluded = allConstituents.some((c) => {
        const ingNorm = normalizeText(c.name);
        return excludedNeedles.some((needle) => ingNorm.includes(needle));
      });
      if (hasExcluded) return false;
    }

    for (const h of requiredHabits) {
      if (!r.eatingHabits?.[h]) return false;
    }

    if (
      householdExcludedUtensils.length > 0 &&
      !isRecipeCompatibleWithEquipment(r, householdExcludedUtensils)
    ) {
      return false;
    }

    if (filters.dishTypes.length > 0) {
      const dishType = classifyDishType(r);
      if (!filters.dishTypes.includes(dishType)) return false;
    }
    if (
      filters.theme !== null &&
      !matchesTheme(r, filters.theme, {
        now: preferencesContext?.now,
        householdName: preferencesContext?.householdName,
        weather: preferencesContext?.weather,
        activeHabits: requiredHabits,
        excludedIngredients: excludedNeedles,
        stockItems: preferencesContext?.stockItems,
        stockIndex: fridgeStockIndex,
        favoriteIds: preferencesContext?.favoriteIds ?? favoriteIds,
        cookedRecipeIds: preferencesContext?.cookedRecipeIds,
        viewedRecipeIds: preferencesContext?.viewedRecipeIds,
        recentRecipeIds: preferencesContext?.recentRecipeIds,
      })
    ) {
      return false;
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
  if (filters.theme === "fridge" && fridgeStockIndex) {
    return [...filtered]
      .map((recipe) => ({
        recipe,
        match: scoreRecipeStockMatch(recipe, fridgeStockIndex),
      }))
      .sort(
        (a, b) =>
          b.match.urgentCount - a.match.urgentCount ||
          b.match.matchedCount - a.match.matchedCount
      )
      .map((entry) => entry.recipe);
  }

  return filtered;
}
