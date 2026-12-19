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
import type { Recipe, RecipeConstituent } from "../../domain/models/recipe";
import type {
  AddStockInput,
  RecipeDeductionResult,
  StockItem,
  UpdateStockInput,
} from "../../domain/models/stock";
import { buildIngredientCatalog } from "../../domain/services/ingredientCategorizer";
import { computeRecipeDeduction } from "../../domain/services/stockService";
import { bootstrapLocalDataPackIfNeeded } from "../../storage/localPackBootstrap";
import { migrateLegacyLocalStorage } from "../../storage/migrations/migrateLegacyKeys";
import { useStorage } from "../../storage/StorageContext";

interface HouseholdContextValue {
  activeHousehold: Household;
  recipes: Recipe[];
  ingredients: RawIngredient[];
  ingredientCatalog: Map<string, CatalogIngredient>;
  favoriteIds: Set<string>;
  stockItems: StockItem[];
  isLoading: boolean;
  error: string | null;
  toggleFavorite: (recipeId: string) => Promise<void>;
  importPack: (pack: PopoteDataPack) => Promise<{ recipes: number; ingredients: number }>;
  exportPack: () => PopoteDataPack;
  clearCatalog: () => Promise<void>;
  addStockItem: (input: AddStockInput) => Promise<StockItem>;
  updateStockItem: (uid: string, patch: UpdateStockInput) => Promise<void>;
  removeStockItem: (uid: string) => Promise<void>;
  deductRecipeFromStock: (
    constituents: RecipeConstituent[],
    covers: number
  ) => Promise<RecipeDeductionResult>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const storage = useStorage();
  const [activeHousehold, setActiveHousehold] = useState<Household>(DEFAULT_LOCAL_HOUSEHOLD);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHouseholdData = useCallback(
    async (householdId: string) => {
      const [loadedRecipes, loadedIngredients, loadedFavs, loadedStock] = await Promise.all([
        storage.recipes.listRecipes(householdId),
        storage.recipes.listIngredients(householdId),
        storage.interactions.listFavoriteIds(householdId),
        storage.stock.listStock(householdId),
      ]);
      setRecipes(loadedRecipes);
      setIngredients(loadedIngredients);
      setFavoriteIds(loadedFavs);
      setStockItems(loadedStock);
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

    let previousSyncedAt: string | null = storage.getSyncStatus?.().lastSyncedAt ?? null;
    const unsubscribe = storage.subscribeSyncStatus?.((nextStatus) => {
      if (
        nextStatus.lastSyncedAt &&
        nextStatus.lastSyncedAt !== previousSyncedAt &&
        !cancelled
      ) {
        previousSyncedAt = nextStatus.lastSyncedAt;
        void loadHouseholdData(activeHousehold.id);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [storage, loadHouseholdData, activeHousehold.id]);

  const ingredientCatalog = useMemo(
    () => buildIngredientCatalog(recipes, ingredients),
    [recipes, ingredients]
  );

  const actions = useMemo(() => {
    const withReload = async <T,>(run: () => Promise<T>): Promise<T> => {
      const result = await run();
      await loadHouseholdData(activeHousehold.id);
      return result;
    };

    const withStockReload = async <T,>(run: () => Promise<T>): Promise<T> => {
      const result = await run();
      setStockItems(await storage.stock.listStock(activeHousehold.id));
      return result;
    };

    return {
      toggleFavorite: async (recipeId: string) => {
        const nowFav = await storage.interactions.toggleFavorite(activeHousehold.id, recipeId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (nowFav) next.add(recipeId);
          else next.delete(recipeId);
          return next;
        });
      },
      importPack: (pack: PopoteDataPack) =>
        withReload(() => storage.recipes.importDataPack(activeHousehold.id, pack)),
      exportPack: (): PopoteDataPack => ({
        format: "popote-data-pack",
        version: 1,
        exportedAt: new Date().toISOString(),
        recipes,
        ingredients,
      }),
      clearCatalog: () => withReload(() => storage.recipes.clearImportedPack(activeHousehold.id)),
      addStockItem: (input: AddStockInput) =>
        withStockReload(() => storage.stock.addStockItem(activeHousehold.id, input)),
      updateStockItem: async (uid: string, patch: UpdateStockInput): Promise<void> => {
        await withStockReload(() => storage.stock.updateStockItem(activeHousehold.id, uid, patch));
      },
      removeStockItem: (uid: string) =>
        withStockReload(() => storage.stock.removeStockItem(activeHousehold.id, uid)),
      deductRecipeFromStock: (constituents: RecipeConstituent[], covers: number) =>
        withStockReload(async () => {
          const result = computeRecipeDeduction(stockItems, constituents, covers);
          await Promise.all([
            storage.stock.upsertStockItems(result.updatedItems),
            storage.stock.removeManyStockItems(activeHousehold.id, result.removedUids),
          ]);
          return result;
        }),
    };
  }, [storage, activeHousehold.id, loadHouseholdData, recipes, ingredients, stockItems]);

  const value: HouseholdContextValue = useMemo(
    () => ({
      activeHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      stockItems,
      isLoading,
      error,
      ...actions,
    }),
    [
      activeHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      stockItems,
      isLoading,
      error,
      actions,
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
