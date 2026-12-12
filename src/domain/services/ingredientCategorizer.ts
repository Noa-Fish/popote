import type {
  CatalogIngredient,
  IngredientDepartment,
  RawIngredient,
} from "../models/ingredient";
import type { Recipe, UnitDefinition } from "../models/recipe";
import { normalizeText } from "./textNormalizer";

export function inferDefaultUnit(unitObj?: UnitDefinition | null): string {
  const labels = (unitObj?.abbreviations || []).map((a) => (a.label || "").toLowerCase());
  if (labels.includes("g") || labels.includes("kg")) return "g";
  if (labels.includes("cl") || labels.includes("ml") || labels.includes("l")) return "cl";
  return "pièce";
}

export function categorizeIngredient(name: string): IngredientDepartment {
  const n = normalizeText(name);
  if (
    /courgette|tomate|champignon|oignon|ail|salade|poivron|carotte|epinard|aubergine|patate|pomme|nectarine|fraise|citron|herbe|persil|basilic|menthe/.test(
      n
    )
  ) {
    return "Fruits & Légumes";
  }
  if (/creme|lait|beurre|fromage|mozzarella|chevre|parmesan|feta|oeuf|yaourt/.test(n)) {
    return "Crèmerie & Œufs";
  }
  if (
    /poulet|boeuf|porc|lardon|jambon|viande|steak|saucisse|knack|crevette|saumon|cabillaud|thon|poisson|colin/.test(
      n
    )
  ) {
    return "Viandes & Poissons";
  }
  if (
    /pate|lasagne|spaghetti|riz|farine|huile|sauce|lentille|miel|sesame|sucre|sel|poivre|pain|toast|wrap/.test(
      n
    )
  ) {
    return "Épicerie";
  }
  return "Autres";
}

export function buildIngredientCatalog(
  recipes: Recipe[],
  extraIngredients: RawIngredient[] = []
): Map<string, CatalogIngredient> {
  const catalog = new Map<string, CatalogIngredient>();

  for (const r of recipes) {
    for (const c of r.constituents || []) {
      if (!c.name) continue;
      const key = c.name.toLowerCase();
      const existing = catalog.get(key);
      if (existing) {
        existing.usageCount++;
        if (!existing.imageUrl && c.imageUrl) existing.imageUrl = c.imageUrl;
        if (!existing.remoteImageUrl && c.remoteImageUrl) {
          existing.remoteImageUrl = c.remoteImageUrl;
        }
      } else {
        catalog.set(key, {
          id: c.id || "",
          name: c.name,
          searchKey: normalizeText(c.name),
          imageUrl: c.imageUrl || "",
          remoteImageUrl: c.remoteImageUrl,
          isBasicIngredient: false,
          defaultUnit: inferDefaultUnit(c.unit),
          category: categorizeIngredient(c.name),
          usageCount: 1,
        });
      }
    }
  }

  for (const ing of extraIngredients) {
    if (!ing.name) continue;
    const key = ing.name.toLowerCase();
    const existing = catalog.get(key);
    if (existing) {
      if (ing.imageUrl) existing.imageUrl = ing.imageUrl;
      if (ing.remoteImageUrl) existing.remoteImageUrl = ing.remoteImageUrl;
      existing.isBasicIngredient = ing.isBasicIngredient;
    } else {
      catalog.set(key, {
        id: ing.id || "",
        name: ing.name,
        searchKey: normalizeText(ing.name),
        imageUrl: ing.imageUrl || "",
        remoteImageUrl: ing.remoteImageUrl,
        isBasicIngredient: ing.isBasicIngredient,
        defaultUnit: "g",
        category: categorizeIngredient(ing.name),
        usageCount: 0,
      });
    }
  }

  return catalog;
}
