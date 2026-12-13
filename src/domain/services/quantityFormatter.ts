import type { RecipeConstituent } from "../models/recipe";

export function formatDuration(minutes?: number | null): string {
  if (!minutes) return "—";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function formatRating(rating?: number | null): string {
  if (rating == null || rating < 0) return "—";
  return String(rating).replace(".", ",");
}

export function formatLikes(count?: number | null): string {
  if (!count) return "0";
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(".", ",")} k`;
  return String(count);
}

export function formatUtensils(list?: string[] | null): string {
  if (!list || list.length === 0) return "";
  if (list.length === 1) return `${list[0]}.`;
  return `${list.slice(0, -1).join(", ")} et ${list[list.length - 1]}.`;
}

function formatFraction(value: number): string {
  const commonFractions: Array<[number, string]> = [
    [2 / 3, "2/3"],
    [3 / 4, "3/4"],
    [2 / 5, "2/5"],
    [3 / 5, "3/5"],
    [4 / 5, "4/5"],
  ];
  for (const [target, label] of commonFractions) {
    if (Math.abs(value - target) < 0.04) return label;
  }
  const denom = Math.max(1, Math.round(1 / value));
  if (denom === 1) return "1";
  return `1/${denom}`;
}

export function formatIngredientQty(constituent: RecipeConstituent, covers: number): string {
  const total = (constituent.quantityPerCover || 0) * covers;
  if (total <= 0) return "";

  const abbrs = constituent.unit?.abbreviations || [];
  const rule =
    abbrs.find(
      (a) => total >= (a.minAmount ?? 0) && (a.maxAmount == null || total < a.maxAmount)
    ) || abbrs[0];

  if (!rule) {
    const rounded = Number(total.toFixed(1)).toLocaleString("fr-FR");
    const unitName = constituent.unit?.name ? ` ${constituent.unit.name}` : "";
    return `${rounded}${unitName}`.trim();
  }

  const cleanLabel = rule.label?.trim() || "";
  const scaled = total * (rule.divisor || 1);

  if (rule.inverse && scaled > 0 && scaled < 1) {
    const frac = formatFraction(scaled);
    return cleanLabel ? `${frac} ${cleanLabel}` : frac;
  }

  const digits = rule.digits ?? 0;
  const formatted = Number(scaled.toFixed(digits)).toLocaleString("fr-FR");
  return cleanLabel ? `${formatted} ${cleanLabel}` : formatted;
}
