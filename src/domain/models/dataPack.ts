import type { RawIngredient } from "./ingredient";
import type { Recipe } from "./recipe";

export interface PopoteDataPack {
  format: "popote-data-pack";
  version: number;
  exportedAt: string;
  recipes: Recipe[];
  ingredients: RawIngredient[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0): number => (typeof v === "number" ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const normalizeList = <T>(raw: unknown, normalize: (item: unknown) => T | null): T[] =>
  arr(raw).map(normalize).filter((item): item is T => item !== null);

function normalizeRecipe(input: unknown): Recipe | null {
  if (!isRecord(input)) return null;
  const title = str(input.title).trim();
  const id = str(input.id).trim();
  const slug = str(input.slug).trim() || id;
  if (!title || !id || !slug) return null;

  const preparationTime = num(input.preparationTime);
  const cookingTime = num(input.cookingTime);
  const covers = num(input.covers);
  const remoteImageUrl = str(input.remoteImageUrl);
  const remoteVideoUrl = str(input.remoteVideoUrl);
  const video = str(input.video);

  return {
    id,
    slug,
    title,
    description: str(input.description),
    author: isRecord(input.author)
      ? {
          name: String(input.author.name || ""),
          imageUrl: String(input.author.imageUrl || ""),
        }
      : null,
    backgroundColor: str(input.backgroundColor, "#14532d"),
    backgroundPatternUrl: str(input.backgroundPatternUrl),
    difficulty: num(input.difficulty, 1),
    likes: num(input.likes),
    votesCount: num(input.votesCount),
    calories: typeof input.calories === "number" ? input.calories : null,
    nutritionalFacts: arr(input.nutritionalFacts).filter(
      isRecord
    ) as unknown as Recipe["nutritionalFacts"],
    utensils: arr(input.utensils).filter((u): u is string => typeof u === "string"),
    scores: arr(input.scores).filter(isRecord) as unknown as Recipe["scores"],
    rating: typeof input.rating === "number" ? input.rating : null,
    preparationTime,
    cookingTime,
    totalTime: num(input.totalTime, preparationTime + cookingTime),
    covers: covers > 0 ? covers : 2,
    priceLevel: num(input.priceLevel, 1),
    priceLabel: str(input.priceLabel),
    eatingHabits: isRecord(input.eatingHabits)
      ? (input.eatingHabits as Recipe["eatingHabits"])
      : {},
    image: str(input.image),
    ...(remoteImageUrl ? { remoteImageUrl } : {}),
    video: video || null,
    ...(remoteVideoUrl ? { remoteVideoUrl } : {}),
    ...(isRecord(input.tip) ? { tip: input.tip as unknown as Recipe["tip"] } : {}),
    constituents: arr(input.constituents).filter(isRecord) as unknown as Recipe["constituents"],
    ...(Array.isArray(input.additionalConstituents)
      ? {
          additionalConstituents: input.additionalConstituents.filter(
            isRecord
          ) as unknown as Recipe["additionalConstituents"],
        }
      : {}),
    directions: arr(input.directions).filter(isRecord) as unknown as Recipe["directions"],
  };
}

function normalizeIngredient(input: unknown): RawIngredient | null {
  if (!isRecord(input)) return null;
  const id = str(input.id).trim();
  const name = str(input.name).trim();
  if (!id || !name) return null;
  const remoteImageUrl = str(input.remoteImageUrl);
  return {
    id,
    name,
    imageUrl: str(input.imageUrl),
    ...(remoteImageUrl ? { remoteImageUrl } : {}),
    isBasicIngredient: Boolean(input.isBasicIngredient),
  };
}

export function parsePopoteDataPack(raw: unknown): PopoteDataPack {
  if (Array.isArray(raw)) {
    const recipes = normalizeList(raw, normalizeRecipe);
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

  if (!isRecord(raw)) {
    throw new Error("Format JSON invalide : objet ou tableau de recettes attendu.");
  }

  if (!Array.isArray(raw.recipes)) {
    throw new Error("Champ 'recipes' manquant dans le fichier PopoteDataPack.");
  }

  const recipes = normalizeList(raw.recipes, normalizeRecipe);
  if (recipes.length === 0) {
    throw new Error("Le catalogue ne contient aucune recette valide.");
  }

  return {
    format: "popote-data-pack",
    version: num(raw.version, 1),
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString(),
    recipes,
    ingredients: normalizeList(raw.ingredients, normalizeIngredient),
  };
}
