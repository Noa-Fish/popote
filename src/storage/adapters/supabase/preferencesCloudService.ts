import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserTastes } from "../../../domain/models/preferences";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS } from "../../../domain/services/recipeFilter";
import { normalizeText } from "../../../domain/services/textNormalizer";
import { translateHouseholdError } from "./householdCloudService";

const VALID_HABIT_SET = new Set<string>(Object.keys(HABIT_LABELS));

interface RawTastesRow {
  diet_habits?: string[] | null;
  excluded_ingredients?: string[] | null;
}

function sanitizeTastes(tastes: UserTastes): UserTastes {
  const dietHabits = Array.from(
    new Set(tastes.dietHabits.filter((h) => VALID_HABIT_SET.has(h)))
  ) as HabitKey[];

  const seen = new Set<string>();
  const excludedIngredients: string[] = [];
  for (const raw of tastes.excludedIngredients) {
    const trimmed = raw.trim().slice(0, 80);
    const key = normalizeText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    excludedIngredients.push(trimmed);
  }

  return { dietHabits, excludedIngredients };
}

export async function upsertUserTastes(
  client: SupabaseClient,
  userId: string,
  tastes: UserTastes
): Promise<UserTastes> {
  const cleaned = sanitizeTastes(tastes);
  const { data, error } = await client
    .from("user_profiles")
    .upsert(
      {
        user_id: userId,
        diet_habits: cleaned.dietHabits,
        excluded_ingredients: cleaned.excludedIngredients,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select("diet_habits, excluded_ingredients")
    .single();
  if (error) throw new Error(translateHouseholdError(error.message));
  const row = data as RawTastesRow | null;
  return {
    dietHabits: (row?.diet_habits ?? []) as HabitKey[],
    excludedIngredients: row?.excluded_ingredients ?? [],
  };
}

export async function updateHouseholdEquipment(
  client: SupabaseClient,
  householdId: string,
  excludedUtensils: string[]
): Promise<string[]> {
  const { data, error } = await client.rpc("update_household_equipment", {
    target_household_id: householdId,
    next_excluded_utensils: excludedUtensils,
  });
  if (error) throw new Error(translateHouseholdError(error.message));
  return Array.isArray(data) ? (data as string[]) : [];
}
