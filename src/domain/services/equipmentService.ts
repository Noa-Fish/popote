import type { EquipmentOption } from "../models/preferences";
import type { Recipe } from "../models/recipe";
import { normalizeText } from "./textNormalizer";

export const ROBOT_CUISEUR_KEY = "robot cuiseur";

const EQUIPMENT_GROUP_MEMBERS: Readonly<Record<string, readonly string[]>> = {
  [ROBOT_CUISEUR_KEY]: ["cookeo", "thermomix", "cook expert"],
};

const MEMBER_TO_GROUP = new Map<string, { key: string; label: string }>([
  ["cookeo", { key: ROBOT_CUISEUR_KEY, label: "Robot cuiseur" }],
  ["thermomix", { key: ROBOT_CUISEUR_KEY, label: "Robot cuiseur" }],
  ["cook expert", { key: ROBOT_CUISEUR_KEY, label: "Robot cuiseur" }],
]);

export const PRIMARY_EQUIPMENT_KEYS: ReadonlySet<string> = new Set([
  "plaques de cuisson",
  "four",
  "air-fryer",
  "mixeur",
  "micro-ondes",
  ROBOT_CUISEUR_KEY,
]);

export const SECONDARY_EQUIPMENT_KEYS: ReadonlySet<string> = new Set([
  "batteur",
  "plat a gratin",
  "plat a tarte",
  "moule a manque",
  "moule a cake",
  "moule a glaces",
  "ramequin",
  "plat a four rond",
  "plat a tourte",
  "rouleau a patisserie",
  "bouilloire",
  "grille-pain",
  "presse-agrumes",
  "fait-tout",
  "gaufrier",
  "panier vapeur",
  "robot patissier",
]);

export const CONFIGURABLE_EQUIPMENT_KEYS: ReadonlySet<string> = new Set([
  ...PRIMARY_EQUIPMENT_KEYS,
  ...SECONDARY_EQUIPMENT_KEYS,
]);

export function normalizeUtensilKey(raw: string): string {
  return normalizeText(raw).trim();
}

export function extractConfigurableEquipment(recipes: readonly Recipe[]): EquipmentOption[] {
  const byKey = new Map<string, EquipmentOption>();

  for (const recipe of recipes) {
    const utensils = recipe.utensils;
    if (!utensils || utensils.length === 0) continue;

    const seenInRecipe = new Set<string>();
    for (const raw of utensils) {
      const trimmed = raw.trim();
      const rawKey = normalizeUtensilKey(trimmed);
      if (!rawKey) continue;

      const grouped = MEMBER_TO_GROUP.get(rawKey);
      const key = grouped ? grouped.key : rawKey;
      const label = grouped ? grouped.label : trimmed;

      if (!CONFIGURABLE_EQUIPMENT_KEYS.has(key) || seenInRecipe.has(key)) continue;

      seenInRecipe.add(key);
      const existing = byKey.get(key);
      if (existing) {
        existing.recipeCount += 1;
      } else {
        byKey.set(key, { key, label, recipeCount: 1 });
      }
    }
  }

  return [...byKey.values()].sort(
    (a, b) => b.recipeCount - a.recipeCount || a.label.localeCompare(b.label, "fr")
  );
}

export function isRecipeCompatibleWithEquipment(
  recipe: Recipe,
  excludedUtensils: readonly string[]
): boolean {
  if (excludedUtensils.length === 0 || !recipe.utensils || recipe.utensils.length === 0) {
    return true;
  }

  const excludedSet = new Set<string>();
  for (const raw of excludedUtensils) {
    const key = normalizeUtensilKey(raw);
    if (!key) continue;
    excludedSet.add(key);
    const members = EQUIPMENT_GROUP_MEMBERS[key];
    if (members) {
      for (const m of members) excludedSet.add(m);
    }
  }
  if (excludedSet.size === 0) return true;

  return !recipe.utensils.some((u) => excludedSet.has(normalizeUtensilKey(u)));
}
