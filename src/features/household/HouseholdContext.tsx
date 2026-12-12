import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PopoteDataPack } from "../../domain/models/dataPack";
import { DEFAULT_LOCAL_HOUSEHOLD, type Household } from "../../domain/models/household";
import type { CatalogIngredient, RawIngredient } from "../../domain/models/ingredient";
import type { Recipe } from "../../domain/models/recipe";
import { buildIngredientCatalog } from "../../domain/services/ingredientCategorizer";
import { bootstrapLocalDataPackIfNeeded } from "../../storage/localPackBootstrap";
import { migrateLegacyLocalStorage } from "../../storage/migrations/migrateLegacyKeys";
import { useStorage } from "../../storage/StorageContext";

interface HouseholdContextValue {
  activeHousehold: Household;
  recipes: Recipe[];
  ingredients: RawIngredient[];
  ingredientCatalog: Map<string, CatalogIngredient>;
  favoriteIds: Set<string>;
  isLoading: boolean;
  error: string | null;
  toggleFavorite: (recipeId: string) => Promise<void>;
  importPack: (pack: PopoteDataPack) => Promise<{ recipes: number; ingredients: number }>;
  exportPack: () => PopoteDataPack;
  clearCatalog: () => Promise<void>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const storage = useStorage();
  const [activeHousehold, setActiveHousehold] = useState<Household>(DEFAULT_LOCAL_HOUSEHOLD);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHouseholdData = useCallback(
    async (householdId: string) => {
      const [loadedRecipes, loadedIngredients, loadedFavs] = await Promise.all([
        storage.recipes.listRecipes(householdId),
        storage.recipes.listIngredients(householdId),
        storage.interactions.listFavoriteIds(householdId),
      ]);
      setRecipes(loadedRecipes);
      setIngredients(loadedIngredients);
      setFavoriteIds(loadedFavs);
    },
    [storage]
  );

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        setIsLoading(true);
        setError(null);
        const household = await storage.households.ensureDefaultHousehold();
        await migrateLegacyLocalStorage(storage, household.id);
        await bootstrapLocalDataPackIfNeeded(storage, household.id);
        if (cancelled) return;
        setActiveHousehold(household);
        await loadHouseholdData(household.id);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erreur d'initialisation du stockage");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [storage, loadHouseholdData]);

  const ingredientCatalog = useMemo(
    () => buildIngredientCatalog(recipes, ingredients),
    [recipes, ingredients]
  );

  const toggleFavorite = useCallback(
    async (recipeId: string) => {
      const nowFav = await storage.interactions.toggleFavorite(activeHousehold.id, recipeId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (nowFav) next.add(recipeId);
        else next.delete(recipeId);
        return next;
      });
    },
    [storage, activeHousehold.id]
  );

  const importPack = useCallback(
    async (pack: PopoteDataPack) => {
      const counts = await storage.recipes.importDataPack(activeHousehold.id, pack);
      await loadHouseholdData(activeHousehold.id);
      return counts;
    },
    [storage, activeHousehold.id, loadHouseholdData]
  );

  const exportPack = useCallback((): PopoteDataPack => {
    return {
      format: "popote-data-pack",
      version: 1,
      exportedAt: new Date().toISOString(),
      recipes,
      ingredients,
    };
  }, [recipes, ingredients]);

  const clearCatalog = useCallback(async () => {
    await storage.recipes.clearImportedPack(activeHousehold.id);
    await loadHouseholdData(activeHousehold.id);
  }, [storage, activeHousehold.id, loadHouseholdData]);

  const value: HouseholdContextValue = useMemo(
    () => ({
      activeHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      isLoading,
      error,
      toggleFavorite,
      importPack,
      exportPack,
      clearCatalog,
    }),
    [
      activeHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      isLoading,
      error,
      toggleFavorite,
      importPack,
      exportPack,
      clearCatalog,
    ]
  );

  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>;
}

export function useHousehold(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext);
  if (!ctx) {
    throw new Error("useHousehold doit être utilisé à l'intérieur de HouseholdProvider");
  }
  return ctx;
}
