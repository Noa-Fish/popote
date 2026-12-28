import type { EquipmentOption } from "../models/preferences";
import type { Recipe } from "../models/recipe";
import { normalizeText } from "./textNormalizer";

export const TRIVIAL_UTENSIL_KEYS: ReadonlySet<string> = new Set([
  "plaques de cuisson",
  "plaque de cuisson",
  "casserole",
  "poele",
  "passoire",
  "econome",
  "rape",
  "fouet",
  "papier cuisson",
  "planche a decouper",
  "couteau",
  "saladier",
  "bol",
  "cuillere",
  "cuillere en bois",
  "spatule",
  "fourchette",
  "assiette",
  "verre doseur",
  "balance",
  "film alimentaire",
  "papier aluminium",
  "presse-ail",
  "presse ail",
  "tasse",
  "verre",
  "couvercle",
  "essuie-tout",
  "torchon",
  "pinceau",
  "pince",
  "louche",
  "ecumoire",
  "ouvre-boite",
  "ouvre boite",
  "ciseaux",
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
      const label = raw.trim();
      const key = normalizeUtensilKey(label);
      if (!key || TRIVIAL_UTENSIL_KEYS.has(key) || seenInRecipe.has(key)) continue;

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
    if (key) excludedSet.add(key);
  }
  if (excludedSet.size === 0) return true;

  return !recipe.utensils.some((u) => excludedSet.has(normalizeUtensilKey(u)));
}
