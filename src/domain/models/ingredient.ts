export type IngredientDepartment =
  | "Fruits & Légumes"
  | "Crèmerie & Œufs"
  | "Viandes & Poissons"
  | "Épicerie"
  | "Autres";

export const INGREDIENT_DEPARTMENTS: IngredientDepartment[] = [
  "Fruits & Légumes",
  "Crèmerie & Œufs",
  "Viandes & Poissons",
  "Épicerie",
  "Autres",
];

export interface RawIngredient {
  id: string;
  name: string;
  imageUrl: string;
  remoteImageUrl?: string;
  isBasicIngredient: boolean;
}

export interface CatalogIngredient extends RawIngredient {
  searchKey: string;
  defaultUnit: string;
  category: IngredientDepartment;
  usageCount: number;
}
