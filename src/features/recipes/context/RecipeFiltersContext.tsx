import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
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

  const setQuickFilter = useCallback((quickFilter: QuickFilterMode) => {
    setFilters((prev) => ({ ...prev, quickFilter }));
  }, []);

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFilters((prev) => ({ ...prev, searchQuery }));
  }, []);

  const addIngredientFilter = useCallback((nameLower: string) => {
    setFilters((prev) => {
      if (prev.selectedIngredients.includes(nameLower)) return prev;
      return {
        ...prev,
        selectedIngredients: [...prev.selectedIngredients, nameLower],
      };
    });
  }, []);

  const removeIngredientFilter = useCallback((nameLower: string) => {
    setFilters((prev) => ({
      ...prev,
      selectedIngredients: prev.selectedIngredients.filter((x) => x !== nameLower),
    }));
  }, []);

  const toggleHabitFilter = useCallback((habit: HabitKey) => {
    setFilters((prev) => {
      const exists = prev.selectedHabits.includes(habit);
      return {
        ...prev,
        selectedHabits: exists
          ? prev.selectedHabits.filter((h) => h !== habit)
          : [...prev.selectedHabits, habit],
      };
    });
  }, []);

  const toggleMaxTimeFilter = useCallback((minutes: number) => {
    setFilters((prev) => ({
      ...prev,
      maxTime: prev.maxTime === minutes ? null : minutes,
    }));
  }, []);

  const togglePriceFilter = useCallback((level: number) => {
    setFilters((prev) => ({
      ...prev,
      priceLevel: prev.priceLevel === level ? null : level,
    }));
  }, []);

  const toggleVideoOnlyFilter = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      videoOnly: !prev.videoOnly,
    }));
  }, []);

  const setSortBy = useCallback((sortBy: RecipeSortOption) => {
    setFilters((prev) => ({ ...prev, sortBy }));
  }, []);

  const resetAdvancedFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      selectedIngredients: [],
      selectedHabits: [],
      maxTime: null,
      priceLevel: null,
      videoOnly: false,
    }));
  }, []);

  const value = useMemo(
    () => ({
      filters,
      setQuickFilter,
      setSearchQuery,
      addIngredientFilter,
      removeIngredientFilter,
      toggleHabitFilter,
      toggleMaxTimeFilter,
      togglePriceFilter,
      toggleVideoOnlyFilter,
      setSortBy,
      resetAdvancedFilters,
    }),
    [
      filters,
      setQuickFilter,
      setSearchQuery,
      addIngredientFilter,
      removeIngredientFilter,
      toggleHabitFilter,
      toggleMaxTimeFilter,
      togglePriceFilter,
      toggleVideoOnlyFilter,
      setSortBy,
      resetAdvancedFilters,
    ]
  );

  return <RecipeFiltersContext.Provider value={value}>{children}</RecipeFiltersContext.Provider>;
}

export function useRecipeFilters(): RecipeFiltersContextValue {
  const ctx = useContext(RecipeFiltersContext);
  if (!ctx) {
    throw new Error("useRecipeFilters doit être utilisé dans RecipeFiltersProvider");
  }
  return ctx;
}
