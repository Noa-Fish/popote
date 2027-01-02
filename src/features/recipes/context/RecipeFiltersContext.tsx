import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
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
import {
  DISH_TYPE_ORDER,
  THEME_LABELS,
  type DishType,
  type ThemeId,
} from "../../../domain/services/recipeThemes";

export const CATALOG_PAGE_SIZE = 30;
export const HOME_BLOCKS_INITIAL = 5;
export const HOME_BLOCKS_STEP = 4;

const VALID_HABITS = Object.keys(HABIT_LABELS) as HabitKey[];
const VALID_THEME_IDS = Object.keys(THEME_LABELS) as ThemeId[];

const VALID_SORTS: readonly RecipeSortOption[] = ["default", "rating", "time", "likes"];
const VALID_TIMES: readonly number[] = [20, 35];
const VALID_PRICES: readonly number[] = [1, 2, 3];

function parseListParam(raw: string | null, lowercase = false): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = lowercase ? part.trim().toLowerCase() : part.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

function parseFiltersFromSearch(search: string): RecipeFilterState {
  const params = new URLSearchParams(search);
  const q = params.get("q") ?? "";
  const f = params.get("f") === "favs" ? "favs" : "all";
  const selectedIngredients = parseListParam(params.get("ing"), true);
  const excludedIngredients = parseListParam(params.get("ex"), true);
  const hRaw = params.get("h") ?? "";
  const selectedHabits = hRaw
    ? hRaw
        .split(",")
        .map((s) => s.trim() as HabitKey)
        .filter((h) => VALID_HABITS.includes(h))
    : [];
  const typeRaw = params.get("type") ?? "";
  const dishTypes = typeRaw
    ? typeRaw
        .split(",")
        .map((s) => s.trim() as DishType)
        .filter((t, idx, arr) => DISH_TYPE_ORDER.includes(t) && arr.indexOf(t) === idx)
    : [];
  const themeRaw = params.get("theme") as ThemeId | null;
  const theme = themeRaw && VALID_THEME_IDS.includes(themeRaw) ? themeRaw : null;
  const tNum = Number(params.get("t"));
  const maxTime = VALID_TIMES.includes(tNum) ? tNum : null;
  const pNum = Number(params.get("p"));
  const priceLevel = VALID_PRICES.includes(pNum) ? pNum : null;
  const videoOnly = params.get("v") === "1";
  const ignoreMyTastes = params.get("tastes") === "0";
  const selectedMemberIds = parseListParam(params.get("members"), false);
  const sortRaw = params.get("sort") as RecipeSortOption | null;
  const sortBy = sortRaw && VALID_SORTS.includes(sortRaw) ? sortRaw : "default";

  return {
    quickFilter: f,
    searchQuery: q,
    selectedIngredients,
    excludedIngredients,
    selectedHabits,
    dishTypes,
    theme,
    maxTime,
    priceLevel,
    videoOnly,
    ignoreMyTastes,
    selectedMemberIds,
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
  if (filters.excludedIngredients.length > 0) {
    params.set("ex", filters.excludedIngredients.join(","));
  }
  if (filters.selectedHabits.length > 0) {
    params.set("h", filters.selectedHabits.join(","));
  }
  if (filters.dishTypes.length > 0) {
    params.set("type", filters.dishTypes.join(","));
  }
  if (filters.theme !== null) {
    params.set("theme", filters.theme);
  }
  if (filters.maxTime !== null) params.set("t", String(filters.maxTime));
  if (filters.priceLevel !== null) params.set("p", String(filters.priceLevel));
  if (filters.videoOnly) params.set("v", "1");
  if (filters.ignoreMyTastes) params.set("tastes", "0");
  if (filters.selectedMemberIds.length > 0) {
    params.set("members", filters.selectedMemberIds.join(","));
  }
  if (filters.sortBy !== "default") params.set("sort", filters.sortBy);
  return params;
}

interface PendingScrollState {
  scrollY: number;
  cardOffsetTop: number | null;
}

interface RecipeFiltersContextValue {
  filters: RecipeFilterState;
  visibleCount: number;
  setVisibleCount: Dispatch<SetStateAction<number>>;
  visibleHomeBlocks: number;
  setVisibleHomeBlocks: Dispatch<SetStateAction<number>>;
  lastViewedRecipeId: string | null;
  rememberViewedRecipe: (recipeId: string) => void;
  rememberCatalogScroll: () => void;
  peekPendingScroll: () => PendingScrollState | null;
  consumePendingScroll: () => PendingScrollState | null;
  setQuickFilter: (mode: QuickFilterMode) => void;
  setSearchQuery: (q: string) => void;
  addIngredientFilter: (nameLower: string) => void;
  removeIngredientFilter: (nameLower: string) => void;
  addExcludedIngredientFilter: (nameLower: string) => void;
  removeExcludedIngredientFilter: (nameLower: string) => void;
  toggleHabitFilter: (habit: HabitKey) => void;
  toggleDishType: (type: DishType) => void;
  setThemeFilter: (theme: ThemeId | null) => void;
  applyThemeShortcut: (theme: ThemeId) => void;
  toggleMaxTimeFilter: (minutes: number) => void;
  togglePriceFilter: (level: number) => void;
  toggleVideoOnlyFilter: () => void;
  toggleIgnoreMyTastes: () => void;
  toggleMemberTastesFilter: (userId: string) => void;
  setSortBy: (sort: RecipeSortOption) => void;
  resetAdvancedFilters: (options?: { disableMyTastes?: boolean }) => void;
}

const RecipeFiltersContext = createContext<RecipeFiltersContextValue | null>(null);

export function RecipeFiltersProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<RecipeFilterState>(() =>
    location.pathname === "/" ? parseFiltersFromSearch(location.search) : INITIAL_FILTER_STATE
  );
  const [visibleCount, setVisibleCount] = useState<number>(CATALOG_PAGE_SIZE);
  const [visibleHomeBlocks, setVisibleHomeBlocks] = useState<number>(HOME_BLOCKS_INITIAL);
  const [lastViewedRecipeId, setLastViewedRecipeId] = useState<string | null>(null);
  const pendingScrollRef = useRef<PendingScrollState | null>(null);

  const prevPathnameRef = useRef<string>(location.pathname);
  const prevSearchRef = useRef<string>(location.search);
  const lastWrittenSearchRef = useRef<string>(
    location.pathname === "/"
      ? serializeFiltersToParams(parseFiltersFromSearch(location.search)).toString()
      : serializeFiltersToParams(INITIAL_FILTER_STATE).toString()
  );

  const resetScrollContext = useCallback(() => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    setVisibleHomeBlocks(HOME_BLOCKS_INITIAL);
    setLastViewedRecipeId(null);
    pendingScrollRef.current = null;
  }, []);

  // Single effect coordinates incoming URL search changes (e.g. `/?f=favs`, Back/Forward)
  // and outgoing filter serialization without race conditions.
  useEffect(() => {
    const prevPathname = prevPathnameRef.current;
    const prevSearch = prevSearchRef.current;
    prevPathnameRef.current = location.pathname;
    prevSearchRef.current = location.search;

    if (location.pathname !== "/") return;

    const currentStr = new URLSearchParams(location.search).toString();
    const locationChanged = prevPathname !== location.pathname || prevSearch !== location.search;

    if (locationChanged && currentStr !== lastWrittenSearchRef.current) {
      // Preserve in-memory filters when returning via plain `<Link to="/">` without query params.
      if (!(prevPathname !== "/" && currentStr === "")) {
        const parsed = parseFiltersFromSearch(location.search);
        lastWrittenSearchRef.current = serializeFiltersToParams(parsed).toString();
        resetScrollContext();
        setFilters(parsed);
        return;
      }
    }

    const nextParams = serializeFiltersToParams(filters);
    const nextStr = nextParams.toString();
    lastWrittenSearchRef.current = nextStr;
    if (nextStr !== currentStr) {
      setSearchParams(nextParams, { replace: true });
    }
  }, [filters, location.pathname, location.search, resetScrollContext, setSearchParams]);

  const rememberViewedRecipe = useCallback((recipeId: string) => {
    const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
    let cardOffsetTop: number | null = null;
    if (typeof document !== "undefined") {
      const cardEl = Array.from(document.querySelectorAll<HTMLElement>("[data-recipe-id]")).find(
        (el) => el.dataset.recipeId === recipeId
      );
      if (cardEl) {
        cardOffsetTop = cardEl.getBoundingClientRect().top;
      }
    }
    setLastViewedRecipeId(recipeId);
    pendingScrollRef.current = { scrollY, cardOffsetTop };
  }, []);

  const rememberCatalogScroll = useCallback(() => {
    const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
    setLastViewedRecipeId(null);
    pendingScrollRef.current = { scrollY, cardOffsetTop: null };
  }, []);

  const peekPendingScroll = useCallback((): PendingScrollState | null => {
    return pendingScrollRef.current;
  }, []);

  const consumePendingScroll = useCallback((): PendingScrollState | null => {
    const state = pendingScrollRef.current;
    pendingScrollRef.current = null;
    return state;
  }, []);

  const setQuickFilter = useCallback(
    (quickFilter: QuickFilterMode) => {
      resetScrollContext();
      setFilters((prev) => ({ ...prev, quickFilter }));
    },
    [resetScrollContext]
  );

  const setSearchQuery = useCallback(
    (searchQuery: string) => {
      resetScrollContext();
      setFilters((prev) => ({ ...prev, searchQuery }));
    },
    [resetScrollContext]
  );

  const addIngredientFilter = useCallback(
    (nameLower: string) => {
      const cleaned = nameLower.trim().toLowerCase();
      if (!cleaned) return;
      setFilters((prev) => {
        if (prev.selectedIngredients.includes(cleaned)) return prev;
        resetScrollContext();
        return {
          ...prev,
          selectedIngredients: [...prev.selectedIngredients, cleaned],
        };
      });
    },
    [resetScrollContext]
  );

  const removeIngredientFilter = useCallback(
    (nameLower: string) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        selectedIngredients: prev.selectedIngredients.filter((x) => x !== nameLower),
      }));
    },
    [resetScrollContext]
  );

  const addExcludedIngredientFilter = useCallback(
    (nameLower: string) => {
      const cleaned = nameLower.trim().toLowerCase();
      if (!cleaned) return;
      setFilters((prev) => {
        if (prev.excludedIngredients.includes(cleaned)) return prev;
        resetScrollContext();
        return {
          ...prev,
          excludedIngredients: [...prev.excludedIngredients, cleaned],
        };
      });
    },
    [resetScrollContext]
  );

  const removeExcludedIngredientFilter = useCallback(
    (nameLower: string) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        excludedIngredients: prev.excludedIngredients.filter((x) => x !== nameLower),
      }));
    },
    [resetScrollContext]
  );

  const toggleHabitFilter = useCallback(
    (habit: HabitKey) => {
      resetScrollContext();
      setFilters((prev) => {
        const exists = prev.selectedHabits.includes(habit);
        return {
          ...prev,
          selectedHabits: exists
            ? prev.selectedHabits.filter((h) => h !== habit)
            : [...prev.selectedHabits, habit],
        };
      });
    },
    [resetScrollContext]
  );

  const toggleDishType = useCallback(
    (type: DishType) => {
      resetScrollContext();
      setFilters((prev) => {
        const exists = prev.dishTypes.includes(type);
        return {
          ...prev,
          dishTypes: exists
            ? prev.dishTypes.filter((t) => t !== type)
            : [...prev.dishTypes, type],
        };
      });
    },
    [resetScrollContext]
  );

  const setThemeFilter = useCallback(
    (theme: ThemeId | null) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        theme,
      }));
    },
    [resetScrollContext]
  );

  const applyThemeShortcut = useCallback(
    (theme: ThemeId) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        quickFilter: "all",
        theme,
      }));
    },
    [resetScrollContext]
  );

  const toggleMaxTimeFilter = useCallback(
    (minutes: number) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        maxTime: prev.maxTime === minutes ? null : minutes,
      }));
    },
    [resetScrollContext]
  );

  const togglePriceFilter = useCallback(
    (level: number) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        priceLevel: prev.priceLevel === level ? null : level,
      }));
    },
    [resetScrollContext]
  );

  const toggleVideoOnlyFilter = useCallback(() => {
    resetScrollContext();
    setFilters((prev) => ({
      ...prev,
      videoOnly: !prev.videoOnly,
    }));
  }, [resetScrollContext]);

  const toggleIgnoreMyTastes = useCallback(() => {
    resetScrollContext();
    setFilters((prev) => ({
      ...prev,
      ignoreMyTastes: !prev.ignoreMyTastes,
    }));
  }, [resetScrollContext]);

  const toggleMemberTastesFilter = useCallback(
    (userId: string) => {
      const id = userId.trim();
      if (!id) return;
      resetScrollContext();
      setFilters((prev) => {
        const exists = prev.selectedMemberIds.includes(id);
        return {
          ...prev,
          selectedMemberIds: exists
            ? prev.selectedMemberIds.filter((m) => m !== id)
            : [...prev.selectedMemberIds, id],
        };
      });
    },
    [resetScrollContext]
  );

  const setSortBy = useCallback(
    (sortBy: RecipeSortOption) => {
      resetScrollContext();
      setFilters((prev) => ({ ...prev, sortBy }));
    },
    [resetScrollContext]
  );

  const resetAdvancedFilters = useCallback(
    (options?: { disableMyTastes?: boolean }) => {
      resetScrollContext();
      setFilters((prev) => ({
        ...prev,
        selectedIngredients: [],
        excludedIngredients: [],
        selectedHabits: [],
        dishTypes: [],
        theme: null,
        maxTime: null,
        priceLevel: null,
        videoOnly: false,
        ignoreMyTastes: Boolean(options?.disableMyTastes),
        selectedMemberIds: [],
      }));
    },
    [resetScrollContext]
  );

  const value = useMemo(
    () => ({
      filters,
      visibleCount,
      setVisibleCount,
      visibleHomeBlocks,
      setVisibleHomeBlocks,
      lastViewedRecipeId,
      rememberViewedRecipe,
      rememberCatalogScroll,
      peekPendingScroll,
      consumePendingScroll,
      setQuickFilter,
      setSearchQuery,
      addIngredientFilter,
      removeIngredientFilter,
      addExcludedIngredientFilter,
      removeExcludedIngredientFilter,
      toggleHabitFilter,
      toggleDishType,
      setThemeFilter,
      applyThemeShortcut,
      toggleMaxTimeFilter,
      togglePriceFilter,
      toggleVideoOnlyFilter,
      toggleIgnoreMyTastes,
      toggleMemberTastesFilter,
      setSortBy,
      resetAdvancedFilters,
    }),
    [
      filters,
      visibleCount,
      visibleHomeBlocks,
      lastViewedRecipeId,
      rememberViewedRecipe,
      rememberCatalogScroll,
      peekPendingScroll,
      consumePendingScroll,
      setQuickFilter,
      setSearchQuery,
      addIngredientFilter,
      removeIngredientFilter,
      addExcludedIngredientFilter,
      removeExcludedIngredientFilter,
      toggleHabitFilter,
      toggleDishType,
      setThemeFilter,
      applyThemeShortcut,
      toggleMaxTimeFilter,
      togglePriceFilter,
      toggleVideoOnlyFilter,
      toggleIgnoreMyTastes,
      toggleMemberTastesFilter,
      setSortBy,
      resetAdvancedFilters,
    ]
  );

  return <RecipeFiltersContext.Provider value={value}>{children}</RecipeFiltersContext.Provider>;
}

export function useOptionalRecipeFilters(): RecipeFiltersContextValue | null {
  return useContext(RecipeFiltersContext);
}

export function useRecipeFilters(): RecipeFiltersContextValue {
  const ctx = useContext(RecipeFiltersContext);
  if (!ctx) {
    throw new Error("useRecipeFilters doit être utilisé dans RecipeFiltersProvider");
  }
  return ctx;
}
