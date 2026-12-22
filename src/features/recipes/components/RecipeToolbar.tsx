import { useState } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { ArrowUpDownIcon, CheckIcon, HeartIcon } from "../../../components/ui/Icons";
import type { QuickFilterMode, RecipeSortOption } from "../../../domain/services/recipeFilter";
import styles from "./RecipeToolbar.module.css";

const SORT_OPTIONS: readonly { value: RecipeSortOption; label: string }[] = [
  { value: "default", label: "Par défaut" },
  { value: "rating", label: "Mieux notées" },
  { value: "time", label: "Plus rapides" },
  { value: "likes", label: "Plus populaires" },
];

interface RecipeToolbarProps {
  quickFilter: QuickFilterMode;
  onQuickFilterChange: (mode: QuickFilterMode) => void;
  sortBy: RecipeSortOption;
  onSortChange: (sort: RecipeSortOption) => void;
}

export function RecipeToolbar({
  quickFilter,
  onQuickFilterChange,
  sortBy,
  onSortChange,
}: RecipeToolbarProps) {
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const isFavs = quickFilter === "favs";
  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? SORT_OPTIONS[0].label;

  return (
    <>
      <div className={styles.toolbar}>
        <button
          type="button"
          aria-pressed={isFavs}
          className={`${styles.favToggle} ${isFavs ? styles.favToggleActive : ""}`}
          onClick={() => onQuickFilterChange(isFavs ? "all" : "favs")}
        >
          <span className={styles.favIcon} aria-hidden="true">
            <HeartIcon filled={isFavs} />
          </span>
          <span>Favoris</span>
        </button>

        <button
          type="button"
          className={styles.sortBtn}
          aria-haspopup="dialog"
          aria-expanded={sortSheetOpen}
          aria-label="Trier les recettes"
          onClick={() => setSortSheetOpen(true)}
        >
          <ArrowUpDownIcon className={styles.sortIcon} />
          <span>{activeSortLabel}</span>
        </button>
      </div>

      <BottomSheet
        open={sortSheetOpen}
        onClose={() => setSortSheetOpen(false)}
        title="Trier les recettes"
      >
        <div className={styles.sortList} role="radiogroup" aria-label="Options de tri">
          {SORT_OPTIONS.map((option) => {
            const isSelected = option.value === sortBy;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`${styles.sortOption} ${isSelected ? styles.sortOptionActive : ""}`}
                onClick={() => {
                  onSortChange(option.value);
                  setSortSheetOpen(false);
                }}
              >
                <span>{option.label}</span>
                {isSelected ? <CheckIcon className={styles.checkIcon} /> : null}
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </>
  );
}
