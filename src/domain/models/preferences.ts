import type { HabitKey } from "./recipe";

export interface UserTastes {
  dietHabits: HabitKey[];
  excludedIngredients: string[];
}

export interface EquipmentOption {
  key: string;
  label: string;
  recipeCount: number;
}
