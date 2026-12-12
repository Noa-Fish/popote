import { HeartIcon } from "../../../components/ui/Icons";
import { Pill } from "../../../components/ui/Pill";
import { SelectDropdown, type SelectOption } from "../../../components/ui/SelectDropdown";
import type { QuickFilterMode, RecipeSortOption } from "../../../domain/services/recipeFilter";
import styles from "./RecipeToolbar.module.css";

const SORT_OPTIONS: readonly SelectOption<RecipeSortOption>[] = [
  { value: "default", label: "Tri : Par défaut" },
  { value: "rating", label: "Mieux notées" },
  { value: "time", label: "Plus rapides" },
  { value: "likes", label: "Plus populaires" },
];

interface RecipeToolbarProps {
  recipeCount: number;
  quickFilter: QuickFilterMode;
  onQuickFilterChange: (mode: QuickFilterMode) => void;
  activeFiltersCount: number;
  onOpenFilters: () => void;
  sortBy: RecipeSortOption;
  onSortChange: (sort: RecipeSortOption) => void;
}

export function RecipeToolbar({
  recipeCount,
  quickFilter,
  onQuickFilterChange,
  activeFiltersCount,
  onOpenFilters,
  sortBy,
  onSortChange,
}: RecipeToolbarProps) {
  return (
    <div className={styles.toolbar}>
      <p className={styles.count}>
        {recipeCount} recette{recipeCount > 1 ? "s" : ""}
      </p>

      <div className={styles.right}>
        <div className={styles.filterPills} role="tablist" aria-label="Filtres rapides">
          <Pill
            role="tab"
            aria-selected={quickFilter === "all"}
            active={quickFilter === "all"}
            onClick={() => onQuickFilterChange("all")}
          >
            Toutes
          </Pill>
          <Pill
            role="tab"
            aria-selected={quickFilter === "favs"}
            coralActive={quickFilter === "favs"}
            iconOnly
            aria-label="Favoris"
            title="Favoris"
            onClick={() => onQuickFilterChange("favs")}
          >
            <HeartIcon filled={quickFilter === "favs"} />
          </Pill>
        </div>

        <div className={styles.controls}>
          <Pill hasAccent={activeFiltersCount > 0} onClick={onOpenFilters}>
            <span>Filtres</span>
            {activeFiltersCount > 0 ? (
              <span className={styles.badgeCount}>{activeFiltersCount}</span>
            ) : null}
          </Pill>

          <SelectDropdown
            value={sortBy}
            options={SORT_OPTIONS}
            onChange={onSortChange}
            ariaLabel="Trier les recettes"
          />
        </div>
      </div>
    </div>
  );
}
