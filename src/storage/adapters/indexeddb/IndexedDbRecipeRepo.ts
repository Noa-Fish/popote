import type { PopoteDataPack } from "../../../domain/models/dataPack";
import type { RawIngredient } from "../../../domain/models/ingredient";
import type { Recipe } from "../../../domain/models/recipe";
import type { RecipeRepository } from "../../contracts";
import type { PopoteDatabase } from "./db";

export class IndexedDbRecipeRepo implements RecipeRepository {
  constructor(private readonly dbPromise: Promise<PopoteDatabase>) {}

  async listRecipes(householdId: string): Promise<Recipe[]> {
    const db = await this.dbPromise;
    const rows = await db.getAllFromIndex("household_recipes", "by_household", householdId);
    return rows.sort((a, b) => a.order - b.order).map((row) => row.recipe);
  }

  async getRecipeBySlug(householdId: string, slug: string): Promise<Recipe | null> {
    const db = await this.dbPromise;
    const row = await db.getFromIndex("household_recipes", "by_household_slug", [
      householdId,
      slug,
    ]);
    return row ? row.recipe : null;
  }

  async listIngredients(householdId: string): Promise<RawIngredient[]> {
    const db = await this.dbPromise;
    const rows = await db.getAllFromIndex("household_ingredients", "by_household", householdId);
    return rows.map((row) => row.ingredient);
  }

  async importDataPack(
    householdId: string,
    pack: PopoteDataPack
  ): Promise<{ recipes: number; ingredients: number }> {
    const db = await this.dbPromise;
    const tx = db.transaction(["household_recipes", "household_ingredients"], "readwrite");
    const recipeStore = tx.objectStore("household_recipes");
    const ingStore = tx.objectStore("household_ingredients");

    const existingRecipeKeys = await recipeStore.index("by_household").getAllKeys(householdId);
    for (const key of existingRecipeKeys) {
      await recipeStore.delete(key);
    }

    const existingIngKeys = await ingStore.index("by_household").getAllKeys(householdId);
    for (const key of existingIngKeys) {
      await ingStore.delete(key);
    }

    for (let i = 0; i < pack.recipes.length; i++) {
      const recipe = pack.recipes[i];
      await recipeStore.put({
        householdId,
        id: recipe.id,
        slug: recipe.slug,
        order: i,
        recipe,
      });
    }

    for (const ingredient of pack.ingredients) {
      await ingStore.put({
        householdId,
        id: ingredient.id,
        ingredient,
      });
    }

    await tx.done;
    return {
      recipes: pack.recipes.length,
      ingredients: pack.ingredients.length,
    };
  }

  async clearImportedPack(householdId: string): Promise<void> {
    const db = await this.dbPromise;
    const tx = db.transaction(["household_recipes", "household_ingredients"], "readwrite");
    const recipeStore = tx.objectStore("household_recipes");
    const ingStore = tx.objectStore("household_ingredients");

    const existingRecipeKeys = await recipeStore.index("by_household").getAllKeys(householdId);
    for (const key of existingRecipeKeys) {
      await recipeStore.delete(key);
    }

    const existingIngKeys = await ingStore.index("by_household").getAllKeys(householdId);
    for (const key of existingIngKeys) {
      await ingStore.delete(key);
    }

    await tx.done;
  }
}
