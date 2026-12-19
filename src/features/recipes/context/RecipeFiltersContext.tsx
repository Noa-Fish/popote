import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { HabitKey } from "../../../domain/models/recipe";
import {
  INITIAL_FILTER_STATE,
  type QuickFilterMode,
  type RecipeFilterState,
  type RecipeSortOption,
} from "../../../domain/services/recipeFilter";

interface RecipeFiltersContextValue {
  filters: RecipeFilterState;
  setQuickFilter: (mode: QuickFilterMode) => void;
  setSearchQuery: (q: string) => void;
  addIngredientFilter: (nameLower: string) => void;
  removeIngredientFilter: (nameLower: string) => void;
  toggleHabitFilter: (habit: HabitKey) => void;
  toggleMaxTimeFilter: (minutes: number) => void;
  togglePriceFilter: (level: number) => void;
  toggleVideoOnlyFilter: () => void;
  setSortBy: (sort: RecipeSortOption) => void;
  resetAdvancedFilters: () => void;
}

const RecipeFiltersContext = createContext<RecipeFiltersContextValue | null>(null);

export function RecipeFiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<RecipeFilterState>(INITIAL_FILTER_STATE);

  const actions = useMemo(() => {
    const patch = (partial: Partial<RecipeFilterState>) =>
      setFilters((prev) => ({ ...prev, ...partial }));

    const toggleNullable = <K extends "maxTime" | "priceLevel">(
      key: K,
      value: NonNullable<RecipeFilterState[K]>
    ) =>
      setFilters((prev) => ({
        ...prev,
        [key]: prev[key] === value ? null : value,
      }));

    return {
      setQuickFilter: (quickFilter: QuickFilterMode) => patch({ quickFilter }),
      setSearchQuery: (searchQuery: string) => patch({ searchQuery }),
      addIngredientFilter: (nameLower: string) =>
        setFilters((prev) =>
          prev.selectedIngredients.includes(nameLower)
            ? prev
            : { ...prev, selectedIngredients: [...prev.selectedIngredients, nameLower] }
        ),
      removeIngredientFilter: (nameLower: string) =>
        setFilters((prev) => ({
          ...prev,
          selectedIngredients: prev.selectedIngredients.filter((x) => x !== nameLower),
        })),
      toggleHabitFilter: (habit: HabitKey) =>
        setFilters((prev) => ({
          ...prev,
          selectedHabits: prev.selectedHabits.includes(habit)
            ? prev.selectedHabits.filter((h) => h !== habit)
            : [...prev.selectedHabits, habit],
        })),
      toggleMaxTimeFilter: (minutes: number) => toggleNullable("maxTime", minutes),
      togglePriceFilter: (level: number) => toggleNullable("priceLevel", level),
      toggleVideoOnlyFilter: () => setFilters((prev) => ({ ...prev, videoOnly: !prev.videoOnly })),
      setSortBy: (sortBy: RecipeSortOption) => patch({ sortBy }),
      resetAdvancedFilters: () =>
        patch({
          selectedIngredients: [],
          selectedHabits: [],
          maxTime: null,
          priceLevel: null,
          videoOnly: false,
        }),
    };
  }, []);

  const value = useMemo(() => ({ filters, ...actions }), [filters, actions]);

  return <RecipeFiltersContext.Provider value={value}>{children}</RecipeFiltersContext.Provider>;
}

export function useRecipeFilters(): RecipeFiltersContextValue {
  const ctx = useContext(RecipeFiltersContext);
  if (!ctx) {
    throw new Error("useRecipeFilters doit être utilisé dans RecipeFiltersProvider");
  }
  return ctx;
}
