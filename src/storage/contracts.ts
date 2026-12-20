import type { PopoteDataPack } from "../domain/models/dataPack";
import type { Household } from "../domain/models/household";
import type { RawIngredient } from "../domain/models/ingredient";
import type { Recipe } from "../domain/models/recipe";
import type { AddStockInput, StockItem, UpdateStockInput } from "../domain/models/stock";

export interface HouseholdRepository {
  ensureDefaultHousehold(): Promise<Household>;
  listHouseholds(): Promise<Household[]>;
  getHousehold(householdId: string): Promise<Household | null>;
}

export interface RecipeRepository {
  listRecipes(householdId: string): Promise<Recipe[]>;
  getRecipeBySlug(householdId: string, slug: string): Promise<Recipe | null>;
  listIngredients(householdId: string): Promise<RawIngredient[]>;
  importDataPack(
    householdId: string,
    pack: PopoteDataPack
  ): Promise<{ recipes: number; ingredients: number }>;
  clearImportedPack(householdId: string): Promise<void>;
}

export interface RecipeInteractionRepository {
  listFavoriteIds(householdId: string): Promise<Set<string>>;
  toggleFavorite(householdId: string, recipeId: string): Promise<boolean>;
  setFavorite(householdId: string, recipeId: string, active: boolean): Promise<void>;
  getNote(householdId: string, recipeId: string): Promise<string>;
  saveNote(householdId: string, recipeId: string, content: string): Promise<void>;
}

export interface StockRepository {
  listStock(householdId: string): Promise<StockItem[]>;
  addStockItem(householdId: string, input: AddStockInput): Promise<StockItem>;
  updateStockItem(
    householdId: string,
    uid: string,
    patch: UpdateStockInput
  ): Promise<StockItem | null>;
  removeStockItem(householdId: string, uid: string): Promise<void>;
  removeManyStockItems(householdId: string, uids: string[]): Promise<void>;
  upsertStockItems(items: StockItem[]): Promise<void>;
}

export interface AppMetaRepository {
  getFlag(key: string): Promise<boolean>;
  setFlag(key: string, value: boolean): Promise<void>;
}

export type SyncState = "local" | "synced" | "syncing" | "pending" | "offline" | "error";

export interface SyncStatus {
  mode: "local" | "hybrid";
  state: SyncState;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface StorageAdapter {
  households: HouseholdRepository;
  recipes: RecipeRepository;
  interactions: RecipeInteractionRepository;
  stock: StockRepository;
  meta: AppMetaRepository;
  getSyncStatus?: () => SyncStatus;
  subscribeSyncStatus?: (listener: (status: SyncStatus) => void) => () => void;
  syncNow?: () => Promise<void>;
  setActiveHouseholdId?: (householdId: string) => void;
  close?: () => void;
}
