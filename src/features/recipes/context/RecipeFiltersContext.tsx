import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { HabitKey } from "../../../domain/models/recipe";
import {
  HABIT_LABELS,
  INITIAL_FILTER_STATE,
  type QuickFilterMode,
  type RecipeFilterState,
  type RecipeSortOption,
} from "../../../domain/services/recipeFilter";

const VALID_HABITS = Object.keys(HABIT_LABELS) as HabitKey[];

const VALID_SORTS: readonly RecipeSortOption[] = ["default", "rating", "time", "likes"];
const VALID_TIMES: readonly number[] = [20, 35];
const VALID_PRICES: readonly number[] = [1, 2, 3];

function parseFiltersFromSearch(search: string): RecipeFilterState {
  const params = new URLSearchParams(search);
  const q = params.get("q") ?? "";
  const f = params.get("f") === "favs" ? "favs" : "all";
  const ingRaw = params.get("ing") ?? "";
  const selectedIngredients = ingRaw
    ? ingRaw
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];
  const hRaw = params.get("h") ?? "";
  const selectedHabits = hRaw
    ? hRaw
        .split(",")
        .map((s) => s.trim() as HabitKey)
        .filter((h) => VALID_HABITS.includes(h))
    : [];
  const tNum = Number(params.get("t"));
  const maxTime = VALID_TIMES.includes(tNum) ? tNum : null;
  const pNum = Number(params.get("p"));
  const priceLevel = VALID_PRICES.includes(pNum) ? pNum : null;
  const videoOnly = params.get("v") === "1";
  const sortRaw = params.get("sort") as RecipeSortOption | null;
  const sortBy = sortRaw && VALID_SORTS.includes(sortRaw) ? sortRaw : "default";

  return {
    quickFilter: f,
    searchQuery: q,
    selectedIngredients,
    selectedHabits,
    maxTime,
    priceLevel,
    videoOnly,
    sortBy,
  };
}

function serializeFiltersToParams(filters: RecipeFilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.searchQuery.trim()) params.set("q", filters.searchQuery.trim());
  if (filters.quickFilter === "favs") params.set("f", "favs");
  if (filters.selectedIngredients.length > 0) {
    params.set("ing", filters.selectedIngredients.join(","));
  }
  if (filters.selectedHabits.length > 0) {
    params.set("h", filters.selectedHabits.join(","));
  }
  if (filters.maxTime !== null) params.set("t", String(filters.maxTime));
  if (filters.priceLevel !== null) params.set("p", String(filters.priceLevel));
  if (filters.videoOnly) params.set("v", "1");
  if (filters.sortBy !== "default") params.set("sort", filters.sortBy);
  return params;
}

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
  const location = useLocation();
  const [, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<RecipeFilterState>(() =>
    location.pathname === "/" ? parseFiltersFromSearch(location.search) : INITIAL_FILTER_STATE
  );

  useEffect(() => {
    if (location.pathname !== "/") return;
    const nextParams = serializeFiltersToParams(filters);
    const nextStr = nextParams.toString();
    const currentStr = new URLSearchParams(location.search).toString();
    if (nextStr !== currentStr) {
      setSearchParams(nextParams, { replace: true });
    }
  }, [filters, location.pathname, location.search, setSearchParams]);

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
