import type { RecipeInteractionRepository } from "../../contracts";
import type { PopoteDatabase } from "./db";

export class IndexedDbInteractionRepo implements RecipeInteractionRepository {
  constructor(private readonly dbPromise: Promise<PopoteDatabase>) {}

  async listFavoriteIds(householdId: string): Promise<Set<string>> {
    const db = await this.dbPromise;
    const rows = await db.getAllFromIndex("recipe_favorites", "by_household", householdId);
    return new Set(rows.map((r) => r.recipeId));
  }

  async toggleFavorite(householdId: string, recipeId: string): Promise<boolean> {
    const db = await this.dbPromise;
    const key: [string, string] = [householdId, recipeId];
    const existing = await db.get("recipe_favorites", key);
    if (existing) {
      await db.delete("recipe_favorites", key);
      return false;
    }
    await db.put("recipe_favorites", {
      householdId,
      recipeId,
      updatedAt: new Date().toISOString(),
    });
    return true;
  }

  async setFavorite(householdId: string, recipeId: string, active: boolean): Promise<void> {
    const db = await this.dbPromise;
    const key: [string, string] = [householdId, recipeId];
    if (active) {
      await db.put("recipe_favorites", {
        householdId,
        recipeId,
        updatedAt: new Date().toISOString(),
      });
    } else {
      await db.delete("recipe_favorites", key);
    }
  }

  async getNote(householdId: string, recipeId: string): Promise<string> {
    const db = await this.dbPromise;
    const row = await db.get("recipe_notes", [householdId, recipeId]);
    return row?.content ?? "";
  }

  async saveNote(householdId: string, recipeId: string, content: string): Promise<void> {
    const db = await this.dbPromise;
    const key: [string, string] = [householdId, recipeId];
    if (!content.trim()) {
      await db.delete("recipe_notes", key);
      return;
    }
    await db.put("recipe_notes", {
      householdId,
      recipeId,
      content,
      updatedAt: new Date().toISOString(),
    });
  }
}
