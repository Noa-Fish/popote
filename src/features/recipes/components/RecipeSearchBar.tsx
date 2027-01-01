import { useMemo, useState } from "react";
import { SearchIcon, SlidersHorizontalIcon } from "../../../components/ui/Icons";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import { normalizeText } from "../../../domain/services/textNormalizer";
import styles from "./RecipeSearchBar.module.css";

interface RecipeSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  ingredientCatalog: Map<string, CatalogIngredient>;
  onSelectIngredient: (nameLower: string) => void;
  activeFiltersCount?: number;
  onOpenFilters?: () => void;
  placeholder?: string;
}

export function RecipeSearchBar({
  query,
  onQueryChange,
  ingredientCatalog,
  onSelectIngredient,
  activeFiltersCount = 0,
  onOpenFilters,
  placeholder = "Recette ou ingrédient…",
}: RecipeSearchBarProps) {
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) {
      return [...ingredientCatalog.values()]
        .sort((a, b) => (b.usageCount ?? 0) - (a.usageCount ?? 0))
        .slice(0, 8);
    }
    const results: CatalogIngredient[] = [];
    for (const ing of ingredientCatalog.values()) {
      if (ing.searchKey.includes(q)) {
        results.push(ing);
        if (results.length >= 8) break;
      }
    }
    return results;
  }, [query, ingredientCatalog]);

  const showSuggestions = focused && suggestions.length > 0;

  return (
    <div className={styles.wrap}>
      <div className={styles.searchRow}>
        <div className={styles.inputBox}>
          <SearchIcon className={styles.icon} />
          <input
            type="search"
            className={styles.input}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            placeholder={placeholder}
            aria-label={
              placeholder === "Recette ou ingrédient…"
                ? "Rechercher une recette ou un ingrédient"
                : placeholder
            }
            autoComplete="off"
          />
        </div>

        {onOpenFilters ? (
          <button
            type="button"
            className={`${styles.filterBtn} ${activeFiltersCount > 0 ? styles.filterBtnActive : ""}`}
            aria-label={
              activeFiltersCount > 0
                ? `Filtres (${activeFiltersCount} actif${activeFiltersCount > 1 ? "s" : ""})`
                : "Filtres"
            }
            onClick={onOpenFilters}
          >
            <SlidersHorizontalIcon className={styles.filterIcon} />
            {activeFiltersCount > 0 ? (
              <span className={styles.filterBadge} aria-hidden="true">
                {activeFiltersCount > 9 ? "9+" : activeFiltersCount}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>

      {showSuggestions ? (
        <div className={styles.suggestions}>
          <span className={styles.sugLabel}>Ingrédient :</span>
          {suggestions.map((ing) => (
            <button
              key={ing.id || ing.name}
              type="button"
              className={styles.sugChip}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectIngredient(ing.name.toLowerCase());
                onQueryChange("");
              }}
            >
              {ing.imageUrl || ing.remoteImageUrl ? (
                <SmartImage
                  src={ing.imageUrl}
                  fallbackSrc={ing.remoteImageUrl}
                  alt=""
                  className={styles.sugChipImg}
                />
              ) : null}
              <span>+ {ing.name}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
