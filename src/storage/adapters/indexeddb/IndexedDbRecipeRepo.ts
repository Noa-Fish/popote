import type { PopoteDataPack } from "../../../domain/models/dataPack";
import type { RawIngredient } from "../../../domain/models/ingredient";
import type { Recipe } from "../../../domain/models/recipe";
import type { RecipeRepository } from "../../contracts";
import type { PopoteDatabase } from "./db";

interface HouseholdIndexedStore {
  index(name: "by_household"): {
    getAllKeys(query: string): Promise<[string, string][]>;
  };
  delete(key: [string, string]): Promise<void>;
}

async function clearByHousehold(
  store: HouseholdIndexedStore,
  householdId: string
): Promise<void> {
  const keys = await store.index("by_household").getAllKeys(householdId);
  await Promise.all(keys.map((key) => store.delete(key)));
}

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

    await Promise.all([
      clearByHousehold(recipeStore, householdId),
      clearByHousehold(ingStore, householdId),
    ]);

    await Promise.all([
      ...pack.recipes.map((recipe, order) =>
        recipeStore.put({
          householdId,
          id: recipe.id,
          slug: recipe.slug,
          order,
          recipe,
        })
      ),
      ...pack.ingredients.map((ingredient) =>
        ingStore.put({
          householdId,
          id: ingredient.id,
          ingredient,
        })
      ),
    ]);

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

    await Promise.all([
      clearByHousehold(recipeStore, householdId),
      clearByHousehold(ingStore, householdId),
    ]);

    await tx.done;
  }
}
