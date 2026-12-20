export type StockZone = string;

export interface StorageZone {
  id: string;
  householdId: string;
  label: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_STOCK_ZONES: { id: string; label: string }[] = [
  { id: "frigo", label: "Frigo" },
  { id: "placard", label: "Placard" },
  { id: "congelateur", label: "Congélateur" },
];

export const STOCK_UNITS = [
  "pièce",
  "g",
  "kg",
  "ml",
  "cl",
  "L",
  "pot",
  "boîte",
  "paquet",
  "tranche",
  "c. à s.",
  "c. à c.",
] as const;

export type ExpiryLevel = "expired" | "soon" | "ok" | "none";

export interface ExpiryInfo {
  level: ExpiryLevel;
  days: number;
  label: string;
}

export interface StockItem {
  uid: string;
  householdId: string;
  ingredientId: string;
  name: string;
  qty: number;
  unit: string;
  zone: StockZone;
  expiresAt: string; // YYYY-MM-DD or ""
  imageUrl: string;
  addedAt: string; // YYYY-MM-DD
  updatedAt: string; // ISO timestamp
}

export interface AddStockInput {
  ingredientId?: string;
  name: string;
  qty: number;
  unit: string;
  zone: StockZone;
  expiresAt?: string;
  imageUrl?: string;
}

export interface UpdateStockInput {
  qty?: number;
  unit?: string;
  zone?: StockZone;
  expiresAt?: string;
}

export interface RecipeDeductionResult {
  updatedItems: StockItem[];
  removedUids: string[];
  deductedNames: string[];
}
