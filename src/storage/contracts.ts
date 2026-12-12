import type { PopoteDataPack } from "../domain/models/dataPack";
import type { Household } from "../domain/models/household";
import type { RawIngredient } from "../domain/models/ingredient";
import type { Recipe } from "../domain/models/recipe";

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

export interface AppMetaRepository {
  getFlag(key: string): Promise<boolean>;
  setFlag(key: string, value: boolean): Promise<void>;
}

export interface StorageAdapter {
  households: HouseholdRepository;
  recipes: RecipeRepository;
  interactions: RecipeInteractionRepository;
  meta: AppMetaRepository;
  close?: () => void;
}
