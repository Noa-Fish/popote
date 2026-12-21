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
import {
  DEFAULT_LOCAL_HOUSEHOLD,
  SHARED_CATALOG_HOUSEHOLD_ID,
  type Household,
} from "../../domain/models/household";
import type { CatalogIngredient, RawIngredient } from "../../domain/models/ingredient";
import type { Recipe, RecipeConstituent } from "../../domain/models/recipe";
import type {
  AddStockInput,
  RecipeDeductionResult,
  StockItem,
  UpdateStockInput,
} from "../../domain/models/stock";
import { buildIngredientCatalog } from "../../domain/services/ingredientCategorizer";
import { computeRecipeDeduction, getExpiryInfo } from "../../domain/services/stockService";
import {
  createCloudHousehold,
  deleteCloudHousehold,
  joinCloudHouseholdByCode,
  leaveCloudHousehold,
  listUserHouseholds,
  renameCloudHousehold,
} from "../../storage/adapters/supabase/householdCloudService";
import { bootstrapLocalDataPackIfNeeded } from "../../storage/localPackBootstrap";
import { migrateLegacyLocalStorage } from "../../storage/migrations/migrateLegacyKeys";
import { useStorage } from "../../storage/StorageContext";
import { useAuth } from "../auth/AuthContext";

const ACTIVE_HOUSEHOLD_STORAGE_KEY = "popote_active_household_id";
const HOUSEHOLDS_CACHE_KEY = "popote_households_cache";

function readCachedHouseholdId(): string | null {
  try {
    return typeof localStorage !== "undefined"
      ? localStorage.getItem(ACTIVE_HOUSEHOLD_STORAGE_KEY)
      : null;
  } catch {
    return null;
  }
}

function writeCachedHouseholdId(id: string) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ACTIVE_HOUSEHOLD_STORAGE_KEY, id);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function readCachedHouseholds(): Household[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(HOUSEHOLDS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Household[]) : [];
  } catch {
    return [];
  }
}

function writeCachedHouseholds(list: Household[]) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(HOUSEHOLDS_CACHE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore
  }
}

interface HouseholdContextValue {
  activeHousehold: Household;
  households: Household[];
  needsHousehold: boolean;
  recipes: Recipe[];
  ingredients: RawIngredient[];
  ingredientCatalog: Map<string, CatalogIngredient>;
  favoriteIds: Set<string>;
  stockItems: StockItem[];
  isLoading: boolean;
  error: string | null;
  switchHousehold: (householdId: string) => Promise<void>;
  createHousehold: (name: string) => Promise<Household>;
  renameHousehold: (householdId: string, name: string) => Promise<void>;
  deleteHousehold: (householdId: string) => Promise<void>;
  leaveHousehold: (householdId: string) => Promise<void>;
  joinHouseholdByCode: (code: string) => Promise<Household | null>;
  refreshHouseholds: () => Promise<Household[]>;
  toggleFavorite: (recipeId: string) => Promise<void>;
  importPack: (pack: PopoteDataPack) => Promise<{ recipes: number; ingredients: number }>;
  exportPack: () => PopoteDataPack;
  clearCatalog: () => Promise<void>;
  addStockItem: (input: AddStockInput) => Promise<StockItem>;
  updateStockItem: (uid: string, patch: UpdateStockInput) => Promise<void>;
  removeStockItem: (uid: string) => Promise<void>;
  restoreStockItems: (items: StockItem[]) => Promise<void>;
  removeExpiredStock: () => Promise<number>;
  deductRecipeFromStock: (
    constituents: RecipeConstituent[],
    covers: number
  ) => Promise<RecipeDeductionResult>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const storage = useStorage();
  const { client, user } = useAuth();

  const [households, setHouseholds] = useState<Household[]>(() => {
    const cached = readCachedHouseholds();
    return cached.length > 0 ? cached : [DEFAULT_LOCAL_HOUSEHOLD];
  });
  const [activeHousehold, setActiveHousehold] = useState<Household>(() => {
    const cachedId = readCachedHouseholdId();
    const cached = readCachedHouseholds();
    return cached.find((h) => h.id === cachedId) ?? cached[0] ?? DEFAULT_LOCAL_HOUSEHOLD;
  });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [needsHousehold, setNeedsHousehold] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHouseholdData = useCallback(
    async (householdId: string) => {
      const [loadedRecipes, loadedIngredients, loadedFavs, loadedStock] = await Promise.all([
        storage.recipes.listRecipes(SHARED_CATALOG_HOUSEHOLD_ID),
        storage.recipes.listIngredients(SHARED_CATALOG_HOUSEHOLD_ID),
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

  const refreshHouseholds = useCallback(async (): Promise<Household[]> => {
    if (!client || !user) {
      const fallback = [DEFAULT_LOCAL_HOUSEHOLD];
      setHouseholds(fallback);
      return fallback;
    }
    const remote = await listUserHouseholds(client, user.id);
    if (remote.length > 0) {
      setHouseholds(remote);
      writeCachedHouseholds(remote);
    } else {
      setHouseholds([]);
      writeCachedHouseholds([]);
    }
    return remote;
  }, [client, user]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        setIsLoading(true);
        setError(null);
        const defaultHousehold = await storage.households.ensureDefaultHousehold();
        await migrateLegacyLocalStorage(storage, defaultHousehold.id);
        await bootstrapLocalDataPackIfNeeded(storage, defaultHousehold.id);

        let chosen: Household | null = defaultHousehold;
        if (client && user) {
          chosen = null;
          const cachedId = readCachedHouseholdId();
          const cachedList = readCachedHouseholds();
          const cachedMatch = cachedList.find((h) => h.id === cachedId) ?? cachedList[0] ?? null;
          if (cachedMatch) chosen = cachedMatch;

          try {
            const remote = await listUserHouseholds(client, user.id);
            if (!cancelled) {
              setHouseholds(remote);
              writeCachedHouseholds(remote);
              chosen = remote.find((h) => h.id === cachedId) ?? remote[0] ?? null;
            }
          } catch {
            // Offline: keep cached households so the user is never bounced out
          }
        }

        if (cancelled) return;
        if (!chosen) {
          setNeedsHousehold(true);
          setActiveHousehold(DEFAULT_LOCAL_HOUSEHOLD);
          setFavoriteIds(new Set());
          setStockItems([]);
          const [loadedRecipes, loadedIngredients] = await Promise.all([
            storage.recipes.listRecipes(SHARED_CATALOG_HOUSEHOLD_ID),
            storage.recipes.listIngredients(SHARED_CATALOG_HOUSEHOLD_ID),
          ]);
          setRecipes(loadedRecipes);
          setIngredients(loadedIngredients);
          return;
        }
        setNeedsHousehold(false);
        setActiveHousehold(chosen);
        writeCachedHouseholdId(chosen.id);
        storage.setActiveHouseholdId?.(chosen.id);
        await loadHouseholdData(chosen.id);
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
  }, [storage, client, user, loadHouseholdData]);

  useEffect(() => {
    let previousSyncedAt: string | null = storage.getSyncStatus?.().lastSyncedAt ?? null;
    const unsubscribe = storage.subscribeSyncStatus?.((nextStatus) => {
      if (nextStatus.lastSyncedAt && nextStatus.lastSyncedAt !== previousSyncedAt) {
        previousSyncedAt = nextStatus.lastSyncedAt;
        void loadHouseholdData(activeHousehold.id);
      }
    });
    return () => {
      unsubscribe?.();
    };
  }, [storage, loadHouseholdData, activeHousehold.id]);

  const switchHousehold = useCallback(
    async (householdId: string) => {
      const target = households.find((h) => h.id === householdId);
      if (!target) return;
      setActiveHousehold(target);
      writeCachedHouseholdId(target.id);
      storage.setActiveHouseholdId?.(target.id);
      await loadHouseholdData(target.id);
    },
    [households, storage, loadHouseholdData]
  );

  const createHousehold = useCallback(
    async (name: string) => {
      if (!client || !user) {
        throw new Error("Connexion requise pour créer un foyer.");
      }
      const created = await createCloudHousehold(client, name);
      const nextList = await refreshHouseholds();
      const target = nextList.find((h) => h.id === created.id) ?? created;
      setNeedsHousehold(false);
      setActiveHousehold(target);
      writeCachedHouseholdId(target.id);
      storage.setActiveHouseholdId?.(target.id);
      await loadHouseholdData(target.id);
      return target;
    },
    [client, user, refreshHouseholds, storage, loadHouseholdData]
  );

  const renameHousehold = useCallback(
    async (householdId: string, name: string) => {
      if (!client || !user) throw new Error("Connexion requise.");
      await renameCloudHousehold(client, householdId, name);
      const nextList = await refreshHouseholds();
      const updated = nextList.find((h) => h.id === householdId);
      if (updated && activeHousehold.id === householdId) {
        setActiveHousehold(updated);
      }
    },
    [client, user, refreshHouseholds, activeHousehold.id]
  );

  const deleteHousehold = useCallback(
    async (householdId: string) => {
      if (!client || !user) throw new Error("Connexion requise.");
      if (householdId === SHARED_CATALOG_HOUSEHOLD_ID) {
        throw new Error("Le foyer catalogue principal ne peut pas être supprimé.");
      }
      await deleteCloudHousehold(client, householdId);
      const nextList = await refreshHouseholds();
      const nextActive = nextList[0] ?? null;
      if (!nextActive) {
        setNeedsHousehold(true);
        setFavoriteIds(new Set());
        setStockItems([]);
        return;
      }
      setNeedsHousehold(false);
      setActiveHousehold(nextActive);
      writeCachedHouseholdId(nextActive.id);
      storage.setActiveHouseholdId?.(nextActive.id);
      await loadHouseholdData(nextActive.id);
    },
    [client, user, refreshHouseholds, storage, loadHouseholdData]
  );

  const leaveHousehold = useCallback(
    async (householdId: string) => {
      if (!client || !user) throw new Error("Connexion requise.");
      await leaveCloudHousehold(client, householdId, user.id);
      const nextList = await refreshHouseholds();
      const nextActive = nextList[0] ?? null;
      if (!nextActive) {
        setNeedsHousehold(true);
        setFavoriteIds(new Set());
        setStockItems([]);
        return;
      }
      setNeedsHousehold(false);
      setActiveHousehold(nextActive);
      writeCachedHouseholdId(nextActive.id);
      storage.setActiveHouseholdId?.(nextActive.id);
      await loadHouseholdData(nextActive.id);
    },
    [client, user, refreshHouseholds, storage, loadHouseholdData]
  );

  const joinHouseholdByCode = useCallback(
    async (code: string) => {
      if (!client || !user) {
        throw new Error("Connexion requise pour rejoindre un foyer.");
      }
      const joinedId = await joinCloudHouseholdByCode(client, code);
      const nextList = await refreshHouseholds();
      const target = nextList.find((h) => h.id === joinedId) ?? null;
      if (target) {
        setNeedsHousehold(false);
        setActiveHousehold(target);
        writeCachedHouseholdId(target.id);
        storage.setActiveHouseholdId?.(target.id);
        await loadHouseholdData(target.id);
      }
      return target;
    },
    [client, user, refreshHouseholds, storage, loadHouseholdData]
  );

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
      const counts = await storage.recipes.importDataPack(SHARED_CATALOG_HOUSEHOLD_ID, pack);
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
    await storage.recipes.clearImportedPack(SHARED_CATALOG_HOUSEHOLD_ID);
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

  const restoreStockItems = useCallback(
    async (items: StockItem[]) => {
      if (items.length === 0) return;
      await storage.stock.upsertStockItems(items);
      await reloadStock();
    },
    [storage, reloadStock]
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

  const value: HouseholdContextValue = useMemo(
    () => ({
      activeHousehold,
      households,
      needsHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      stockItems,
      isLoading,
      error,
      switchHousehold,
      createHousehold,
      renameHousehold,
      deleteHousehold,
      leaveHousehold,
      joinHouseholdByCode,
      refreshHouseholds,
      toggleFavorite,
      importPack,
      exportPack,
      clearCatalog,
      addStockItem,
      updateStockItem,
      removeStockItem,
      restoreStockItems,
      removeExpiredStock,
      deductRecipeFromStock,
    }),
    [
      activeHousehold,
      households,
      needsHousehold,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      stockItems,
      isLoading,
      error,
      switchHousehold,
      createHousehold,
      renameHousehold,
      deleteHousehold,
      leaveHousehold,
      joinHouseholdByCode,
      refreshHouseholds,
      toggleFavorite,
      importPack,
      exportPack,
      clearCatalog,
      addStockItem,
      updateStockItem,
      removeStockItem,
      restoreStockItems,
      removeExpiredStock,
      deductRecipeFromStock,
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
