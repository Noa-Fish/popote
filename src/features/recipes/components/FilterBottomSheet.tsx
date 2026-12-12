import { BottomSheet } from "../../../components/ui/BottomSheet";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS, type RecipeFilterState } from "../../../domain/services/recipeFilter";
import { IngredientAutocomplete } from "./IngredientAutocomplete";
import styles from "./FilterBottomSheet.module.css";

interface FilterBottomSheetProps {
  open: boolean;
  onClose: () => void;
  matchingCount: number;
  filters: RecipeFilterState;
  ingredientCatalog: Map<string, CatalogIngredient>;
  onAddIngredient: (nameLower: string) => void;
  onRemoveIngredient: (nameLower: string) => void;
  onToggleHabit: (habit: HabitKey) => void;
  onToggleMaxTime: (minutes: number) => void;
  onTogglePrice: (level: number) => void;
  onToggleVideoOnly: () => void;
  onResetAll: () => void;
}

export function FilterBottomSheet({
  open,
  onClose,
  matchingCount,
  filters,
  ingredientCatalog,
  onAddIngredient,
  onRemoveIngredient,
  onToggleHabit,
  onToggleMaxTime,
  onTogglePrice,
  onToggleVideoOnly,
  onResetAll,
}: FilterBottomSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Filtrer les recettes"
      footer={
        <>
          <button type="button" className={styles.resetBtn} onClick={onResetAll}>
            Tout effacer
          </button>
          <button type="button" className={styles.applyBtn} onClick={onClose}>
            Afficher les {matchingCount} recette{matchingCount > 1 ? "s" : ""}
          </button>
        </>
      }
    >
      <div className={styles.group}>
        <label>Par ingrédient</label>
        <IngredientAutocomplete
          ingredientCatalog={ingredientCatalog}
          onSelect={(ing) => onAddIngredient(ing.name.toLowerCase())}
        />
        {filters.selectedIngredients.length > 0 ? (
          <div className={styles.selectedChips}>
            {filters.selectedIngredients.map((nameLower) => {
              const ing = ingredientCatalog.get(nameLower);
              return (
                <span key={nameLower} className={styles.selChip}>
                  {ing?.imageUrl || ing?.remoteImageUrl ? (
                    <SmartImage
                      src={ing.imageUrl}
                      fallbackSrc={ing.remoteImageUrl}
                      alt=""
                      className={styles.selChipImg}
                    />
                  ) : null}
                  <span>{ing?.name || nameLower}</span>
                  <button
                    type="button"
                    className={styles.selChipBtn}
                    onClick={() => onRemoveIngredient(nameLower)}
                    aria-label={`Retirer ${ing?.name || nameLower}`}
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className={styles.group}>
        <label>Régimes</label>
        <div className={styles.chipGroup}>
          {(Object.entries(HABIT_LABELS) as [HabitKey, string][]).map(([key, label]) => {
            const active = filters.selectedHabits.includes(key);
            return (
              <button
                key={key}
                type="button"
                className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                onClick={() => onToggleHabit(key)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.group}>
        <label>Temps max</label>
        <div className={styles.chipGroup}>
          {[20, 35].map((mins) => {
            const active = filters.maxTime === mins;
            return (
              <button
                key={mins}
                type="button"
                className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                onClick={() => onToggleMaxTime(mins)}
              >
                ≤ {mins} min
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.group}>
        <label>Budget &amp; Format</label>
        <div className={styles.chipGroup}>
          {[1, 2, 3].map((p) => {
            const active = filters.priceLevel === p;
            return (
              <button
                key={p}
                type="button"
                className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                onClick={() => onTogglePrice(p)}
              >
                {"€".repeat(p)}
              </button>
            );
          })}
          <button
            type="button"
            className={`${styles.chipOpt} ${filters.videoOnly ? styles.chipOptActive : ""}`}
            onClick={onToggleVideoOnly}
          >
            Avec vidéo
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
