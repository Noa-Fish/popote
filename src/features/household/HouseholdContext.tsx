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
  StorageZone,
  UpdateStockInput,
} from "../../domain/models/stock";
import { buildIngredientCatalog } from "../../domain/services/ingredientCategorizer";
import { computeRecipeDeduction, getExpiryInfo } from "../../domain/services/stockService";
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
  zones: StorageZone[];
  isLoading: boolean;
  error: string | null;
  toggleFavorite: (recipeId: string) => Promise<void>;
  importPack: (pack: PopoteDataPack) => Promise<{ recipes: number; ingredients: number }>;
  exportPack: () => PopoteDataPack;
  clearCatalog: () => Promise<void>;
  addStockItem: (input: AddStockInput) => Promise<StockItem>;
  updateStockItem: (uid: string, patch: UpdateStockInput) => Promise<void>;
  removeStockItem: (uid: string) => Promise<void>;
  removeExpiredStock: () => Promise<number>;
  deductRecipeFromStock: (
    constituents: RecipeConstituent[],
    covers: number
  ) => Promise<RecipeDeductionResult>;
  createZone: (label: string) => Promise<StorageZone>;
  renameZone: (zoneId: string, label: string) => Promise<void>;
  reorderZones: (orderedZoneIds: string[]) => Promise<void>;
  deleteZone: (zoneId: string, reassignToZoneId?: string) => Promise<void>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const storage = useStorage();
  const [activeHousehold, setActiveHousehold] = useState<Household>(DEFAULT_LOCAL_HOUSEHOLD);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [zones, setZones] = useState<StorageZone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHouseholdData = useCallback(
    async (householdId: string) => {
      const [loadedRecipes, loadedIngredients, loadedFavs, loadedStock, loadedZones] =
        await Promise.all([
          storage.recipes.listRecipes(householdId),
          storage.recipes.listIngredients(householdId),
          storage.interactions.listFavoriteIds(householdId),
          storage.stock.listStock(householdId),
          storage.zones.ensureDefaultZones(householdId),
        ]);
      setRecipes(loadedRecipes);
      setIngredients(loadedIngredients);
      setFavoriteIds(loadedFavs);
      setStockItems(loadedStock);
      setZones(loadedZones);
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

  const reloadStock = useCallback(async () => {
    const next = await storage.stock.listStock(activeHousehold.id);
    setStockItems(next);
  }, [storage, activeHousehold.id]);

  const addStockItem = useCallback(
    async (input: AddStockInput) => {
      const created = await storage.stock.addStockItem(activeHousehold.id, input);
      await reloadStock();
      return created;
    },
    [storage, activeHousehold.id, reloadStock]
  );

  const updateStockItem = useCallback(
    async (uid: string, patch: UpdateStockInput) => {
      await storage.stock.updateStockItem(activeHousehold.id, uid, patch);
      await reloadStock();
    },
    [storage, activeHousehold.id, reloadStock]
  );

  const removeStockItem = useCallback(
    async (uid: string) => {
      await storage.stock.removeStockItem(activeHousehold.id, uid);
      await reloadStock();
    },
    [storage, activeHousehold.id, reloadStock]
  );

  const removeExpiredStock = useCallback(async () => {
    const expiredUids = stockItems
      .filter((item) => getExpiryInfo(item.expiresAt).level === "expired")
      .map((item) => item.uid);
    if (expiredUids.length === 0) return 0;
    await storage.stock.removeManyStockItems(activeHousehold.id, expiredUids);
    await reloadStock();
    return expiredUids.length;
  }, [storage, activeHousehold.id, stockItems, reloadStock]);

  const deductRecipeFromStock = useCallback(
    async (constituents: RecipeConstituent[], covers: number) => {
      const result = computeRecipeDeduction(stockItems, constituents, covers);
      await Promise.all([
        storage.stock.upsertStockItems(result.updatedItems),
        storage.stock.removeManyStockItems(activeHousehold.id, result.removedUids),
      ]);
      await reloadStock();
      return result;
    },
    [storage, activeHousehold.id, stockItems, reloadStock]
  );

  const createZone = useCallback(
    async (label: string) => {
      const created = await storage.zones.createZone(activeHousehold.id, label);
      setZones(await storage.zones.listZones(activeHousehold.id));
      return created;
    },
    [storage, activeHousehold.id]
  );

  const renameZone = useCallback(
    async (zoneId: string, label: string) => {
      await storage.zones.renameZone(activeHousehold.id, zoneId, label);
      setZones(await storage.zones.listZones(activeHousehold.id));
    },
    [storage, activeHousehold.id]
  );

  const reorderZones = useCallback(
    async (orderedZoneIds: string[]) => {
      const next = await storage.zones.reorderZones(activeHousehold.id, orderedZoneIds);
      setZones(next);
    },
    [storage, activeHousehold.id]
  );

  const deleteZone = useCallback(
    async (zoneId: string, reassignToZoneId?: string) => {
      await storage.zones.deleteZone(activeHousehold.id, zoneId, reassignToZoneId);
      const [nextZones, nextStock] = await Promise.all([
        storage.zones.listZones(activeHousehold.id),
        storage.stock.listStock(activeHousehold.id),
      ]);
      setZones(nextZones);
      setStockItems(nextStock);
    },
    [storage, activeHousehold.id]
  );

  const value: HouseholdContextValue = useMemo(
    () => ({
      activeHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      stockItems,
      zones,
      isLoading,
      error,
      toggleFavorite,
      importPack,
      exportPack,
      clearCatalog,
      addStockItem,
      updateStockItem,
      removeStockItem,
      removeExpiredStock,
      deductRecipeFromStock,
      createZone,
      renameZone,
      reorderZones,
      deleteZone,
    }),
    [
      activeHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      stockItems,
      zones,
      isLoading,
      error,
      toggleFavorite,
      importPack,
      exportPack,
      clearCatalog,
      addStockItem,
      updateStockItem,
      removeStockItem,
      removeExpiredStock,
      deductRecipeFromStock,
      createZone,
      renameZone,
      reorderZones,
      deleteZone,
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
