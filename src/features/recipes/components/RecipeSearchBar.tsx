import { useMemo, useState } from "react";
import { SearchIcon } from "../../../components/ui/Icons";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import { normalizeText } from "../../../domain/services/textNormalizer";
import styles from "./RecipeSearchBar.module.css";

interface RecipeSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  ingredientCatalog: Map<string, CatalogIngredient>;
  onSelectIngredient: (nameLower: string) => void;
}

export function RecipeSearchBar({
  query,
  onQueryChange,
  ingredientCatalog,
  onSelectIngredient,
}: RecipeSearchBarProps) {
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return [];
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
      <div className={styles.inputBox}>
        <SearchIcon className={styles.icon} />
        <input
          type="search"
          className={styles.input}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder="Rechercher une recette ou un ingrédient…"
          aria-label="Rechercher une recette ou un ingrédient"
          autoComplete="off"
        />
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
                setFocused(false);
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
