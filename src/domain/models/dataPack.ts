import type { RawIngredient } from "./ingredient";
import type { Recipe } from "./recipe";

export interface PopoteDataPack {
  format: "popote-data-pack";
  version: number;
  exportedAt: string;
  recipes: Recipe[];
  ingredients: RawIngredient[];
}

function normalizeRecipe(input: unknown): Recipe | null {
  if (!input || typeof input !== "object") return null;
  const r = input as Record<string, unknown>;
  const title = typeof r.title === "string" ? r.title.trim() : "";
  const id = typeof r.id === "string" && r.id.trim() ? r.id.trim() : "";
  const slug = typeof r.slug === "string" && r.slug.trim() ? r.slug.trim() : id;
  if (!title || !id || !slug) return null;

  return {
    id,
    slug,
    title,
    description: typeof r.description === "string" ? r.description : "",
    author:
      r.author && typeof r.author === "object"
        ? {
            name: String((r.author as Record<string, unknown>).name || ""),
            imageUrl: String((r.author as Record<string, unknown>).imageUrl || ""),
          }
        : null,
    backgroundColor: typeof r.backgroundColor === "string" ? r.backgroundColor : "#14532d",
    backgroundPatternUrl: typeof r.backgroundPatternUrl === "string" ? r.backgroundPatternUrl : "",
    difficulty: typeof r.difficulty === "number" ? r.difficulty : 1,
    likes: typeof r.likes === "number" ? r.likes : 0,
    votesCount: typeof r.votesCount === "number" ? r.votesCount : 0,
    calories: typeof r.calories === "number" ? r.calories : null,
    nutritionalFacts: Array.isArray(r.nutritionalFacts) ? r.nutritionalFacts : [],
    utensils: Array.isArray(r.utensils) ? r.utensils.filter((u): u is string => typeof u === "string") : [],
    scores: Array.isArray(r.scores) ? r.scores : [],
    rating: typeof r.rating === "number" ? r.rating : null,
    preparationTime: typeof r.preparationTime === "number" ? r.preparationTime : 0,
    cookingTime: typeof r.cookingTime === "number" ? r.cookingTime : 0,
    totalTime:
      typeof r.totalTime === "number"
        ? r.totalTime
        : (typeof r.preparationTime === "number" ? r.preparationTime : 0) +
          (typeof r.cookingTime === "number" ? r.cookingTime : 0),
    covers: typeof r.covers === "number" && r.covers > 0 ? r.covers : 2,
    priceLevel: typeof r.priceLevel === "number" ? r.priceLevel : 1,
    priceLabel: typeof r.priceLabel === "string" ? r.priceLabel : "",
    eatingHabits:
      r.eatingHabits && typeof r.eatingHabits === "object"
        ? (r.eatingHabits as Recipe["eatingHabits"])
        : {},
    image: typeof r.image === "string" ? r.image : "",
    ...(typeof r.remoteImageUrl === "string" && r.remoteImageUrl
      ? { remoteImageUrl: r.remoteImageUrl }
      : {}),
    video: typeof r.video === "string" && r.video ? r.video : null,
    ...(typeof r.remoteVideoUrl === "string" && r.remoteVideoUrl
      ? { remoteVideoUrl: r.remoteVideoUrl }
      : {}),
    ...(r.tip && typeof r.tip === "object" ? { tip: r.tip as Recipe["tip"] } : {}),
    constituents: Array.isArray(r.constituents) ? r.constituents : [],
    ...(Array.isArray(r.additionalConstituents)
      ? { additionalConstituents: r.additionalConstituents }
      : {}),
    directions: Array.isArray(r.directions) ? r.directions : [],
  };
}

function normalizeIngredient(input: unknown): RawIngredient | null {
  if (!input || typeof input !== "object") return null;
  const i = input as Record<string, unknown>;
  const id = typeof i.id === "string" ? i.id.trim() : "";
  const name = typeof i.name === "string" ? i.name.trim() : "";
  if (!id || !name) return null;
  return {
    id,
    name,
    imageUrl: typeof i.imageUrl === "string" ? i.imageUrl : "",
    ...(typeof i.remoteImageUrl === "string" && i.remoteImageUrl
      ? { remoteImageUrl: i.remoteImageUrl }
      : {}),
    isBasicIngredient: Boolean(i.isBasicIngredient),
  };
}

export function parsePopoteDataPack(raw: unknown): PopoteDataPack {
  if (Array.isArray(raw)) {
    const recipes = raw.map(normalizeRecipe).filter((r): r is Recipe => r !== null);
    if (recipes.length === 0) {
      throw new Error("Aucune recette valide trouvée dans le fichier JSON.");
    }
    return {
      format: "popote-data-pack",
      version: 1,
      exportedAt: new Date().toISOString(),
      recipes,
      ingredients: [],
    };
  }

  if (!raw || typeof raw !== "object") {
    throw new Error("Format JSON invalide : objet ou tableau de recettes attendu.");
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.recipes)) {
    throw new Error("Champ 'recipes' manquant dans le fichier PopoteDataPack.");
  }

  const recipes = obj.recipes.map(normalizeRecipe).filter((r): r is Recipe => r !== null);
  if (recipes.length === 0) {
    throw new Error("Le catalogue ne contient aucune recette valide.");
  }

  const ingredients = Array.isArray(obj.ingredients)
    ? obj.ingredients.map(normalizeIngredient).filter((i): i is RawIngredient => i !== null)
    : [];

  return {
    format: "popote-data-pack",
    version: typeof obj.version === "number" ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
    recipes,
    ingredients,
  };
}
