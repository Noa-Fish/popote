import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useOnlineStatus } from "../../app/useOnlineStatus";
import {
  DEFAULT_LOCAL_HOUSEHOLD,
  SHARED_CATALOG_HOUSEHOLD_ID,
  type Household,
  type HouseholdMember,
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
import {
  computeRecipeDeduction,
  getExpiryInfo,
  sortStockByName,
} from "../../domain/services/stockService";
import {
  createCloudHousehold,
  deleteCloudHousehold,
  joinCloudHouseholdByCode,
  leaveCloudHousehold,
  listHouseholdMembers,
  listUserHouseholds,
  renameCloudHousehold,
} from "../../storage/adapters/supabase/householdCloudService";
import { updateHouseholdEquipment as updateCloudHouseholdEquipment } from "../../storage/adapters/supabase/preferencesCloudService";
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

function membersCacheKey(householdId: string): string {
  return `popote_household_members_${householdId}`;
}

function readCachedMembers(householdId: string): HouseholdMember[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(membersCacheKey(householdId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HouseholdMember[]) : [];
  } catch {
    return [];
  }
}

function writeCachedMembers(householdId: string, list: HouseholdMember[]) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(membersCacheKey(householdId), JSON.stringify(list));
    }
  } catch {
    // ignore
  }
}

interface HouseholdContextValue {
  activeHousehold: Household;
  households: Household[];
  members: HouseholdMember[];
  needsHousehold: boolean;
  householdRequiredOpen: boolean;
  closeHouseholdRequired: () => void;
  isOnline: boolean;
  isSyncingCatalog: boolean;
  recipes: Recipe[];
  ingredients: RawIngredient[];
  ingredientCatalog: Map<string, CatalogIngredient>;
  favoriteIds: Set<string>;
  removedFavoriteUndo: { id: string; title: string } | null;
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
  refreshMembers: () => Promise<HouseholdMember[]>;
  updateHouseholdEquipment: (excludedUtensils: string[]) => Promise<string[]>;
  toggleFavorite: (recipeId: string) => Promise<void>;
  undoRemoveFavorite: () => Promise<void>;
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
  const isOnline = useOnlineStatus();

  const [households, setHouseholds] = useState<Household[]>(() => {
    const cached = readCachedHouseholds();
    return cached.length > 0 ? cached : [DEFAULT_LOCAL_HOUSEHOLD];
  });
  const [activeHousehold, setActiveHousehold] = useState<Household>(() => {
    const cachedId = readCachedHouseholdId();
    const cached = readCachedHouseholds();
    return cached.find((h) => h.id === cachedId) ?? cached[0] ?? DEFAULT_LOCAL_HOUSEHOLD;
  });
  const [members, setMembers] = useState<HouseholdMember[]>(() =>
    readCachedMembers(activeHousehold.id)
  );
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [removedFavoriteUndo, setRemovedFavoriteUndo] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);
  const [needsHousehold, setNeedsHousehold] = useState(false);
  const [householdRequiredOpen, setHouseholdRequiredOpen] = useState(false);
  const closeHouseholdRequired = useCallback(() => setHouseholdRequiredOpen(false), []);
  const [error, setError] = useState<string | null>(null);

  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;
  const activeHouseholdIdRef = useRef(activeHousehold.id);
  activeHouseholdIdRef.current = activeHousehold.id;
  const favoriteUndoTimerRef = useRef<number | null>(null);

  const clearFavoriteUndo = useCallback(() => {
    if (favoriteUndoTimerRef.current !== null) {
      window.clearTimeout(favoriteUndoTimerRef.current);
      favoriteUndoTimerRef.current = null;
    }
    setRemovedFavoriteUndo(null);
  }, []);

  useEffect(() => {
    return () => {
      if (favoriteUndoTimerRef.current !== null) {
        window.clearTimeout(favoriteUndoTimerRef.current);
      }
    };
  }, []);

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
      return { loadedRecipes };
    },
    [storage]
  );

  const refreshActiveHousehold = useCallback(
    async (householdId: string) => {
      if (!storage.refreshHousehold || !isOnlineRef.current) return;
      try {
        const updated = await storage.refreshHousehold(householdId);
        if (updated && activeHouseholdIdRef.current === householdId) {
          const [loadedFavs, loadedStock] = await Promise.all([
            storage.interactions.listFavoriteIds(householdId),
            storage.stock.listStock(householdId),
          ]);
          setFavoriteIds(loadedFavs);
          setStockItems(loadedStock);
        }
      } catch {
        // Keep last cached state when refresh fails transiently
      }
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
      const updatedActive = remote.find((h) => h.id === activeHouseholdIdRef.current);
      if (updatedActive) {
        setActiveHousehold(updatedActive);
      }
    } else {
      setHouseholds([]);
      writeCachedHouseholds([]);
    }
    return remote;
  }, [client, user]);

  const refreshMembers = useCallback(async (): Promise<HouseholdMember[]> => {
    const targetHouseholdId = activeHouseholdIdRef.current;
    if (!client || !user || needsHousehold || activeHousehold.mode !== "cloud") {
      setMembers([]);
      return [];
    }
    if (!isOnlineRef.current) {
      const cached = readCachedMembers(targetHouseholdId);
      setMembers(cached);
      return cached;
    }
    try {
      const loaded = await listHouseholdMembers(client, targetHouseholdId);
      writeCachedMembers(targetHouseholdId, loaded);
      if (activeHouseholdIdRef.current === targetHouseholdId) {
        setMembers(loaded);
      }
      return loaded;
    } catch {
      const cached = readCachedMembers(targetHouseholdId);
      if (activeHouseholdIdRef.current === targetHouseholdId) {
        setMembers(cached);
      }
      return cached;
    }
  }, [client, user, needsHousehold, activeHousehold.mode]);

  const updateHouseholdEquipment = useCallback(
    async (excludedUtensils: string[]): Promise<string[]> => {
      if (needsHousehold) {
        throw new Error("Rejoignez ou créez un foyer pour configurer les équipements.");
      }
      const targetId = activeHousehold.id;
      const prevHouseholds = households;
      const prevActive = activeHousehold;

      const patchList = (list: Household[], nextExcluded: string[]) =>
        list.map((h) => (h.id === targetId ? { ...h, excludedUtensils: nextExcluded } : h));

      const optimisticList = patchList(households, excludedUtensils);
      setHouseholds(optimisticList);
      setActiveHousehold((prev) =>
        prev.id === targetId ? { ...prev, excludedUtensils } : prev
      );
      writeCachedHouseholds(optimisticList);

      if (!client || !user || activeHousehold.mode !== "cloud") {
        return excludedUtensils;
      }

      try {
        const saved = await updateCloudHouseholdEquipment(client, targetId, excludedUtensils);
        setHouseholds((prev) => {
          const next = patchList(prev, saved);
          writeCachedHouseholds(next);
          return next;
        });
        setActiveHousehold((prev) =>
          prev.id === targetId ? { ...prev, excludedUtensils: saved } : prev
        );
        return saved;
      } catch (err) {
        setHouseholds(prevHouseholds);
        setActiveHousehold(prevActive);
        writeCachedHouseholds(prevHouseholds);
        throw err;
      }
    },
    [client, user, needsHousehold, activeHousehold, households]
  );

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        setIsLoading(true);
        setError(null);
        const defaultHousehold = await storage.households.ensureDefaultHousehold();
        if (!storage.isCloudBacked) {
          await migrateLegacyLocalStorage(storage, defaultHousehold.id);
          await bootstrapLocalDataPackIfNeeded(storage, defaultHousehold.id);
        }

        let chosen: Household | null = defaultHousehold;
        let cachedHouseholdId: string | null = null;
        let usedCachedHousehold = false;

        if (client && user) {
          chosen = null;
          cachedHouseholdId = readCachedHouseholdId();
          const cachedList = readCachedHouseholds();
          const cachedMatch =
            cachedList.find((h) => h.id === cachedHouseholdId) ?? cachedList[0] ?? null;

          if (cachedMatch) {
            chosen = cachedMatch;
            usedCachedHousehold = true;
          } else if (isOnlineRef.current) {
            try {
              const remote = await listUserHouseholds(client, user.id);
              if (!cancelled) {
                setHouseholds(remote);
                writeCachedHouseholds(remote);
                chosen = remote.find((h) => h.id === cachedHouseholdId) ?? remote[0] ?? null;
              }
            } catch {
              // Offline / transient failure: keep cached households
            }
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
          if (storage.refreshCatalogIfNeeded && isOnlineRef.current) {
            if (loadedRecipes.length === 0) setIsSyncingCatalog(true);
            void storage
              .refreshCatalogIfNeeded()
              .then(async (changed) => {
                if (!cancelled && changed) {
                  const [r, ing] = await Promise.all([
                    storage.recipes.listRecipes(SHARED_CATALOG_HOUSEHOLD_ID),
                    storage.recipes.listIngredients(SHARED_CATALOG_HOUSEHOLD_ID),
                  ]);
                  setRecipes(r);
                  setIngredients(ing);
                }
              })
              .catch(() => {})
              .finally(() => {
                if (!cancelled) setIsSyncingCatalog(false);
              });
          }
          return;
        }

        setNeedsHousehold(false);
        setActiveHousehold(chosen);
        writeCachedHouseholdId(chosen.id);
        const { loadedRecipes } = await loadHouseholdData(chosen.id);

        if (isOnlineRef.current) {
          const catalogTask = storage.refreshCatalogIfNeeded
            ? (() => {
                if (loadedRecipes.length === 0) setIsSyncingCatalog(true);
                return storage
                  .refreshCatalogIfNeeded()
                  .then(async (changed) => {
                    if (!cancelled && changed) {
                      const [r, ing] = await Promise.all([
                        storage.recipes.listRecipes(SHARED_CATALOG_HOUSEHOLD_ID),
                        storage.recipes.listIngredients(SHARED_CATALOG_HOUSEHOLD_ID),
                      ]);
                      setRecipes(r);
                      setIngredients(ing);
                    }
                  })
                  .catch(() => {})
                  .finally(() => {
                    if (!cancelled) setIsSyncingCatalog(false);
                  });
              })()
            : Promise.resolve();

          const householdsBgTask =
            client && user && usedCachedHousehold
              ? listUserHouseholds(client, user.id)
                  .then(async (remote) => {
                    if (cancelled) return;
                    setHouseholds(remote);
                    writeCachedHouseholds(remote);
                    if (remote.length === 0) {
                      setNeedsHousehold(true);
                      setActiveHousehold(DEFAULT_LOCAL_HOUSEHOLD);
                      setFavoriteIds(new Set());
                      setStockItems([]);
                      return;
                    }
                    const nextChosen =
                      remote.find((h) => h.id === cachedHouseholdId) ?? remote[0];
                    if (nextChosen.id !== chosen.id) {
                      setActiveHousehold(nextChosen);
                      writeCachedHouseholdId(nextChosen.id);
                      await loadHouseholdData(nextChosen.id);
                      await refreshActiveHousehold(nextChosen.id);
                    } else if (
                      nextChosen.name !== chosen.name ||
                      nextChosen.role !== chosen.role ||
                      JSON.stringify(nextChosen.excludedUtensils ?? []) !==
                        JSON.stringify(chosen.excludedUtensils ?? [])
                    ) {
                      setActiveHousehold(nextChosen);
                    }
                  })
                  .catch(() => {
                    // Keep cached households when offline or network fails transiently
                  })
              : Promise.resolve();

          void Promise.all([catalogTask, refreshActiveHousehold(chosen.id), householdsBgTask]);
        }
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
  }, [storage, client, user, loadHouseholdData, refreshActiveHousehold]);

  // Refresh live household data (never the recipe catalog) when coming back online or refocusing tab.
  useEffect(() => {
    if (!isOnline || needsHousehold || isLoading) return;
    void refreshActiveHousehold(activeHousehold.id);
  }, [isOnline, needsHousehold, isLoading, activeHousehold.id, refreshActiveHousehold]);

  useEffect(() => {
    if (needsHousehold || activeHousehold.mode !== "cloud" || !client || !user) {
      setMembers([]);
      return;
    }
    setMembers(readCachedMembers(activeHousehold.id));
    if (isOnline) {
      void refreshMembers();
    }
  }, [
    activeHousehold.id,
    activeHousehold.mode,
    needsHousehold,
    client,
    user,
    isOnline,
    refreshMembers,
  ]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isOnlineRef.current && !needsHousehold) {
        void refreshActiveHousehold(activeHouseholdIdRef.current);
        void refreshMembers();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [needsHousehold, refreshActiveHousehold, refreshMembers]);

  const switchHousehold = useCallback(
    async (householdId: string) => {
      const target = households.find((h) => h.id === householdId);
      if (!target) return;
      clearFavoriteUndo();
      setActiveHousehold(target);
      writeCachedHouseholdId(target.id);
      await loadHouseholdData(target.id);
      await refreshActiveHousehold(target.id);
    },
    [households, clearFavoriteUndo, loadHouseholdData, refreshActiveHousehold]
  );

  const createHousehold = useCallback(
    async (name: string) => {
      if (!client || !user) {
        throw new Error("Connexion requise pour créer un foyer.");
      }
      const created = await createCloudHousehold(client, name);
      const nextList = await refreshHouseholds();
      const target = nextList.find((h) => h.id === created.id) ?? created;
      clearFavoriteUndo();
      setNeedsHousehold(false);
      setActiveHousehold(target);
      writeCachedHouseholdId(target.id);
      await loadHouseholdData(target.id);
      await refreshActiveHousehold(target.id);
      return target;
    },
    [client, user, refreshHouseholds, clearFavoriteUndo, loadHouseholdData, refreshActiveHousehold]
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
      clearFavoriteUndo();
      if (!nextActive) {
        setNeedsHousehold(true);
        setFavoriteIds(new Set());
        setStockItems([]);
        return;
      }
      setNeedsHousehold(false);
      setActiveHousehold(nextActive);
      writeCachedHouseholdId(nextActive.id);
      await loadHouseholdData(nextActive.id);
      await refreshActiveHousehold(nextActive.id);
    },
    [client, user, refreshHouseholds, clearFavoriteUndo, loadHouseholdData, refreshActiveHousehold]
  );

  const leaveHousehold = useCallback(
    async (householdId: string) => {
      if (!client || !user) throw new Error("Connexion requise.");
      await leaveCloudHousehold(client, householdId, user.id);
      const nextList = await refreshHouseholds();
      const nextActive = nextList[0] ?? null;
      clearFavoriteUndo();
      if (!nextActive) {
        setNeedsHousehold(true);
        setFavoriteIds(new Set());
        setStockItems([]);
        return;
      }
      setNeedsHousehold(false);
      setActiveHousehold(nextActive);
      writeCachedHouseholdId(nextActive.id);
      await loadHouseholdData(nextActive.id);
      await refreshActiveHousehold(nextActive.id);
    },
    [client, user, refreshHouseholds, clearFavoriteUndo, loadHouseholdData, refreshActiveHousehold]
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
        clearFavoriteUndo();
        setNeedsHousehold(false);
        setActiveHousehold(target);
        writeCachedHouseholdId(target.id);
        await loadHouseholdData(target.id);
        await refreshActiveHousehold(target.id);
      }
      return target;
    },
    [client, user, refreshHouseholds, clearFavoriteUndo, loadHouseholdData, refreshActiveHousehold]
  );

  const ingredientCatalog = useMemo(
    () => buildIngredientCatalog(recipes, ingredients),
    [recipes, ingredients]
  );

  const toggleFavorite = useCallback(
    async (recipeId: string) => {
      if (needsHousehold) {
        setHouseholdRequiredOpen(true);
        return;
      }
      const previous = new Set(favoriteIds);
      const wasFav = previous.has(recipeId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFav) next.delete(recipeId);
        else next.add(recipeId);
        return next;
      });
      if (wasFav) {
        const title = recipes.find((r) => r.id === recipeId)?.title ?? "Recette";
        if (favoriteUndoTimerRef.current !== null) {
          window.clearTimeout(favoriteUndoTimerRef.current);
        }
        setRemovedFavoriteUndo({ id: recipeId, title });
        favoriteUndoTimerRef.current = window.setTimeout(() => {
          favoriteUndoTimerRef.current = null;
          setRemovedFavoriteUndo(null);
        }, 6000);
      } else if (removedFavoriteUndo?.id === recipeId) {
        clearFavoriteUndo();
      }
      try {
        await storage.interactions.setFavorite(activeHousehold.id, recipeId, !wasFav);
      } catch (err) {
        setFavoriteIds(previous);
        if (wasFav) {
          clearFavoriteUndo();
        }
        throw err;
      }
    },
    [
      needsHousehold,
      storage,
      activeHousehold.id,
      favoriteIds,
      recipes,
      removedFavoriteUndo,
      clearFavoriteUndo,
    ]
  );

  const undoRemoveFavorite = useCallback(async () => {
    const target = removedFavoriteUndo;
    if (!target) return;
    clearFavoriteUndo();
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      next.add(target.id);
      return next;
    });
    try {
      await storage.interactions.setFavorite(activeHousehold.id, target.id, true);
    } catch (err) {
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      throw err;
    }
  }, [storage, activeHousehold.id, removedFavoriteUndo, clearFavoriteUndo]);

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
      const previous = stockItems;
      setStockItems((prev) => {
        const next: StockItem[] = [];
        for (const item of prev) {
          if (item.uid !== uid) {
            next.push(item);
            continue;
          }
          const nextQty = patch.qty !== undefined ? Number(patch.qty.toFixed(2)) : item.qty;
          if (nextQty <= 0) continue;
          next.push({
            ...item,
            qty: nextQty,
            unit: patch.unit !== undefined ? patch.unit.trim() || item.unit : item.unit,
            zone: patch.zone ?? item.zone,
            expiresAt: patch.expiresAt !== undefined ? patch.expiresAt.trim() : item.expiresAt,
          });
        }
        return sortStockByName(next);
      });
      try {
        await storage.stock.updateStockItem(activeHousehold.id, uid, patch);
        await reloadStock();
      } catch (err) {
        setStockItems(previous);
        throw err;
      }
    },
    [storage, activeHousehold.id, stockItems, reloadStock]
  );

  const removeStockItem = useCallback(
    async (uid: string) => {
      const previous = stockItems;
      setStockItems((prev) => prev.filter((item) => item.uid !== uid));
      try {
        await storage.stock.removeStockItem(activeHousehold.id, uid);
        await reloadStock();
      } catch (err) {
        setStockItems(previous);
        throw err;
      }
    },
    [storage, activeHousehold.id, stockItems, reloadStock]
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
      members,
      needsHousehold,
      householdRequiredOpen,
      closeHouseholdRequired,
      isOnline,
      isSyncingCatalog,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      removedFavoriteUndo,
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
      refreshMembers,
      updateHouseholdEquipment,
      toggleFavorite,
      undoRemoveFavorite,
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
      members,
      needsHousehold,
      householdRequiredOpen,
      closeHouseholdRequired,
      isOnline,
      isSyncingCatalog,
      recipes,
      ingredients,
      ingredientCatalog,
      favoriteIds,
      removedFavoriteUndo,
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
      refreshMembers,
      updateHouseholdEquipment,
      toggleFavorite,
      undoRemoveFavorite,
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
