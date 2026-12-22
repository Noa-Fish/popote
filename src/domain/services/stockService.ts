import type { RecipeConstituent } from "../models/recipe";
import type {
  ExpiryInfo,
  RecipeDeductionResult,
  StockItem,
  StockZone,
} from "../models/stock";
import { normalizeText } from "./textNormalizer";

export function toIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function offsetIsoDate(daysFromToday: number, baseDate: Date = new Date()): string {
  const next = new Date(baseDate);
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() + daysFromToday);
  return toIsoDate(next);
}

export function parseLocalDate(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setHours(0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function getExpiryInfo(
  expiresAt?: string | null,
  referenceDate: Date = new Date()
): ExpiryInfo {
  if (!expiresAt) {
    return { level: "none", days: 999, label: "Sans DLC" };
  }

  const target = parseLocalDate(expiresAt);
  if (!target) {
    return { level: "none", days: 999, label: "Sans DLC" };
  }

  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (days < 0) {
    return {
      level: "expired",
      days,
      label: days === -1 ? "Expiré hier" : `Expiré (${Math.abs(days)} j)`,
    };
  }

  if (days === 0) {
    return { level: "soon", days: 0, label: "Aujourd'hui" };
  }

  if (days <= 3) {
    return { level: "soon", days, label: `J-${days}` };
  }

  return { level: "ok", days, label: `J-${days}` };
}

const UNIT_PLURALS: Record<string, string> = {
  pièce: "pièces",
  pot: "pots",
  boîte: "boîtes",
  paquet: "paquets",
  tranche: "tranches",
};

export function formatStockQty(qty: number, unit: string): string {
  const rounded = Number(qty.toFixed(2));
  const formattedQty = rounded.toLocaleString("fr-FR");
  const label = rounded >= 2 ? (UNIT_PLURALS[unit] ?? unit) : unit;
  return `${formattedQty} ${label}`;
}

export interface StockFillLevel {
  id: "presque_vide" | "moitie" | "entame" | "plein";
  label: string;
  percentLabel: string;
  ariaLabel: string;
  ratio: number;
}

export interface ComputedFillLevel extends StockFillLevel {
  targetQty: number;
  disabled: boolean;
}

export const STOCK_FILL_LEVELS: readonly StockFillLevel[] = [
  { id: "presque_vide", label: "Presque vide", percentLabel: "25 %", ariaLabel: "Presque vide (25 %)", ratio: 0.25 },
  { id: "moitie", label: "Moitié", percentLabel: "50 %", ariaLabel: "Moitié (50 %)", ratio: 0.5 },
  { id: "entame", label: "Entamé", percentLabel: "75 %", ariaLabel: "Entamé (75 %)", ratio: 0.75 },
  { id: "plein", label: "Plein", percentLabel: "100 %", ariaLabel: "Plein (100 %)", ratio: 1 },
];

const MEASURABLE_UNITS = new Set(["g", "kg", "ml", "cl", "l"]);

export function isMeasurableStockUnit(unit: string): boolean {
  return MEASURABLE_UNITS.has(unit.trim().toLowerCase());
}

export function getUnitMinStep(unit: string): number {
  const norm = unit.trim().toLowerCase();
  if (norm === "g" || norm === "ml") return 1;
  if (norm === "cl") return 0.5;
  if (norm === "kg" || norm === "l") return 0.01;
  return 1;
}

export function roundQtyForUnit(value: number, unit: string): number {
  const norm = unit.trim().toLowerCase();
  if (norm === "g" || norm === "ml") return Math.round(value);
  if (norm === "cl") return Math.round(value * 2) / 2;
  if (norm === "kg" || norm === "l") return Math.round(value * 100) / 100;
  return Number(value.toFixed(2));
}

/**
 * Evaluates levels from 100% down to 25%: disables any level whose rounded quantity
 * is <= 0 OR equals a higher level's already-kept rounded quantity.
 * Returns items in display order (25%, 50%, 75%, 100%).
 */
export function computeStockFillLevels(
  initialQty: number,
  unit: string
): ComputedFillLevel[] {
  const seen = new Set<number>();
  const computedDescending: ComputedFillLevel[] = [];

  for (let i = STOCK_FILL_LEVELS.length - 1; i >= 0; i -= 1) {
    const level = STOCK_FILL_LEVELS[i];
    const targetQty = roundQtyForUnit(initialQty * level.ratio, unit);
    const disabled = !Number.isFinite(targetQty) || targetQty <= 0 || seen.has(targetQty);
    if (!disabled) {
      seen.add(targetQty);
    }
    computedDescending.push({ ...level, targetQty, disabled });
  }

  return computedDescending.reverse();
}

export function getStockFillRatio(qty: number, initialQty?: number | null): number | null {
  if (initialQty == null || !Number.isFinite(initialQty) || initialQty <= 0) return null;
  if (!Number.isFinite(qty) || qty < 0) return 0;
  return Math.max(0, Math.min(1, qty / initialQty));
}

export type StockFillTier = "low" | "mid" | "high" | "full";

export function getStockFillTier(ratio: number): StockFillTier {
  if (ratio <= 0.25) return "low";
  if (ratio <= 0.5) return "mid";
  if (ratio <= 0.75) return "high";
  return "full";
}

export function resolveNextInitialQty(
  current: Pick<StockItem, "qty" | "unit" | "initialQty">,
  nextQty: number,
  nextUnit: string
): number {
  const roundedNext = Number(nextQty.toFixed(2));
  if (current.unit.trim().toLowerCase() !== nextUnit.trim().toLowerCase()) {
    return roundedNext;
  }
  const prevBase =
    current.initialQty != null && current.initialQty > 0 ? current.initialQty : current.qty;
  return Number(Math.max(prevBase, roundedNext).toFixed(2));
}

export function sortStockByName(items: StockItem[]): StockItem[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export function isUrgentStockItem(
  item: StockItem,
  referenceDate: Date = new Date()
): boolean {
  const { level } = getExpiryInfo(item.expiresAt, referenceDate);
  return level === "expired" || level === "soon";
}

export function sortStockByUrgency(
  items: StockItem[],
  referenceDate: Date = new Date()
): StockItem[] {
  return [...items].sort((a, b) => {
    const da = getExpiryInfo(a.expiresAt, referenceDate).days;
    const db = getExpiryInfo(b.expiresAt, referenceDate).days;
    if (da !== db) return da - db;
    return a.name.localeCompare(b.name, "fr");
  });
}

export function filterStockItems(
  items: StockItem[],
  options: { zone?: StockZone | "all"; query?: string }
): StockItem[] {
  const { zone = "all", query = "" } = options;
  const normQuery = normalizeText(query).trim();

  return items.filter((item) => {
    if (zone !== "all" && item.zone !== zone) return false;
    if (!normQuery) return true;
    return normalizeText(item.name).includes(normQuery);
  });
}

export function isSameStockMergeKey(
  a: Pick<StockItem, "name" | "zone" | "unit" | "expiresAt">,
  b: Pick<StockItem, "name" | "zone" | "unit" | "expiresAt">
): boolean {
  return (
    normalizeText(a.name).trim() === normalizeText(b.name).trim() &&
    a.zone === b.zone &&
    normalizeText(a.unit).trim() === normalizeText(b.unit).trim() &&
    (a.expiresAt || "") === (b.expiresAt || "")
  );
}

export function findMatchingStockItem(
  items: StockItem[],
  constituent: Pick<RecipeConstituent, "id" | "name">
): StockItem | undefined {
  const available = items.filter((item) => item.qty > 0);
  if (constituent.id) {
    const byId = available.find((item) => item.ingredientId === constituent.id);
    if (byId) return byId;
  }

  const target = normalizeText(constituent.name).trim();
  if (!target) return undefined;

  const exact = available.find((item) => normalizeText(item.name).trim() === target);
  if (exact) return exact;

  return available.find((item) => {
    const normItem = normalizeText(item.name).trim();
    return normItem.length >= 3 && (target.includes(normItem) || normItem.includes(target));
  });
}

function getConstituentAmountInStockUnit(
  constituent: RecipeConstituent,
  covers: number,
  stockUnit: string
): number {
  const rawTotal = (constituent.quantityPerCover || 0) * covers;
  if (rawTotal <= 0) return 0;

  const unitNorm = normalizeText(stockUnit).trim();
  const recipeUnitName = normalizeText(constituent.unit?.name).trim();
  const abbrs = constituent.unit?.abbreviations || [];
  const matchingRule = abbrs.find((a) => normalizeText(a.label).trim() === unitNorm);

  if (matchingRule) {
    const val = matchingRule.inverse ? 1 / rawTotal : rawTotal * (matchingRule.divisor || 1);
    return Number(val.toFixed(2));
  }

  // Common base unit conversions when recipe unit is kg / L / gram / liter
  if (unitNorm === "g" && (recipeUnitName === "kg" || recipeUnitName === "kilogram" || recipeUnitName === "gram")) {
    return Number((rawTotal * 1000).toFixed(1));
  }
  if (unitNorm === "kg" && recipeUnitName === "g") {
    return Number((rawTotal / 1000).toFixed(3));
  }
  if (unitNorm === "ml" && (recipeUnitName === "l" || recipeUnitName === "liter")) {
    return Number((rawTotal * 1000).toFixed(1));
  }
  if (unitNorm === "cl" && (recipeUnitName === "l" || recipeUnitName === "liter")) {
    return Number((rawTotal * 100).toFixed(1));
  }

  return Number(Math.max(0.1, rawTotal).toFixed(2));
}

export function computeRecipeDeduction(
  items: StockItem[],
  constituents: RecipeConstituent[],
  covers: number
): RecipeDeductionResult {
  const working = items.map((item) => ({ ...item }));
  const updatedMap = new Map<string, StockItem>();
  const removedSet = new Set<string>();
  const deductedNames: string[] = [];
  const nowIso = new Date().toISOString();

  for (const constituent of constituents) {
    const match = findMatchingStockItem(
      working.filter((item) => !removedSet.has(item.uid)),
      constituent
    );
    if (!match) continue;

    const amount = getConstituentAmountInStockUnit(constituent, covers, match.unit);
    const nextQty = amount > 0 ? Number((match.qty - amount).toFixed(2)) : 0;

    deductedNames.push(constituent.name);

    if (nextQty <= 0) {
      removedSet.add(match.uid);
      updatedMap.delete(match.uid);
      match.qty = 0;
    } else {
      match.qty = nextQty;
      match.updatedAt = nowIso;
      updatedMap.set(match.uid, match);
    }
  }

  return {
    updatedItems: Array.from(updatedMap.values()),
    removedUids: Array.from(removedSet),
    deductedNames,
  };
}
