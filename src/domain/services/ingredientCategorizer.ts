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

const DEPARTMENT_RULES: ReadonlyArray<[RegExp, IngredientDepartment]> = [
  [
    /courgette|tomate|champignon|oignon|ail|salade|poivron|carotte|epinard|aubergine|patate|pomme|nectarine|fraise|citron|herbe|persil|basilic|menthe/,
    "Fruits & Légumes",
  ],
  [/creme|lait|beurre|fromage|mozzarella|chevre|parmesan|feta|oeuf|yaourt/, "Crèmerie & Œufs"],
  [
    /poulet|boeuf|porc|lardon|jambon|viande|steak|saucisse|knack|crevette|saumon|cabillaud|thon|poisson|colin/,
    "Viandes & Poissons",
  ],
  [
    /pate|lasagne|spaghetti|riz|farine|huile|sauce|lentille|miel|sesame|sucre|sel|poivre|pain|toast|wrap/,
    "Épicerie",
  ],
];

export function categorizeIngredient(name: string): IngredientDepartment {
  const n = normalizeText(name);
  return DEPARTMENT_RULES.find(([pattern]) => pattern.test(n))?.[1] ?? "Autres";
}

function createCatalogEntry(
  source: Pick<RawIngredient, "id" | "name" | "imageUrl" | "remoteImageUrl">,
  overrides: { isBasicIngredient: boolean; defaultUnit: string; usageCount: number }
): CatalogIngredient {
  return {
    id: source.id || "",
    name: source.name,
    searchKey: normalizeText(source.name),
    imageUrl: source.imageUrl || "",
    remoteImageUrl: source.remoteImageUrl,
    category: categorizeIngredient(source.name),
    ...overrides,
  };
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
        catalog.set(
          key,
          createCatalogEntry(c, {
            isBasicIngredient: false,
            defaultUnit: inferDefaultUnit(c.unit),
            usageCount: 1,
          })
        );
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
      catalog.set(
        key,
        createCatalogEntry(ing, {
          isBasicIngredient: ing.isBasicIngredient,
          defaultUnit: "g",
          usageCount: 0,
        })
      );
    }
  }

  return catalog;
}
