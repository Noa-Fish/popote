export type HabitKey =
  | "vegetarian"
  | "vegan"
  | "porkless"
  | "glutenFree"
  | "dairyFree"
  | "pescatarian";

export type EatingHabits = Partial<Record<HabitKey, boolean>> & Record<string, boolean | undefined>;

export interface UnitAbbreviation {
  minAmount: number;
  maxAmount: number | null;
  digits: number;
  divisor: number;
  inverse: boolean;
  label: string;
}

export interface UnitDefinition {
  name: string;
  abbreviations: UnitAbbreviation[];
}

export interface RecipeConstituent {
  id: string;
  name: string;
  quantityPerCover: number;
  isOptional: boolean;
  imageUrl: string;
  remoteImageUrl?: string;
  unit: UnitDefinition | null;
}

export interface InvolvedIngredient {
  id: string;
  name: string;
  imageUrl: string;
  remoteImageUrl?: string;
}

export interface RecipeDirection {
  label: string;
  videoTimecodeStart: number | null;
  involvedIngredients: InvolvedIngredient[];
}

export interface NutritionalFact {
  label: string;
  amount: number;
  unit: string;
}

export interface RecipeScore {
  id: string;
  label: string;
  score: string;
  description: string;
}

export interface RecipeAuthor {
  name: string;
  imageUrl: string;
}

export interface RecipeTip {
  title: string;
  description: string;
  authorName?: string;
  authorRole?: string;
  authorImageUrl?: string;
}

export interface Recipe {
  id: string;
  slug: string;
  title: string;
  description: string;
  author: RecipeAuthor | null;
  backgroundColor: string;
  backgroundPatternUrl: string;
  difficulty: number;
  likes: number;
  votesCount: number;
  calories: number | null;
  nutritionalFacts: NutritionalFact[];
  utensils: string[];
  scores: RecipeScore[];
  rating: number | null;
  preparationTime: number;
  cookingTime: number;
  totalTime: number;
  covers: number;
  priceLevel: number;
  priceLabel: string;
  eatingHabits: EatingHabits;
  tags?: string[];
  image: string;
  remoteImageUrl?: string;
  video: string | null;
  remoteVideoUrl?: string;
  tip?: RecipeTip | null;
  constituents: RecipeConstituent[];
  additionalConstituents?: RecipeConstituent[];
  directions: RecipeDirection[];
}
