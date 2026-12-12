import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS, type RecipeFilterState } from "../../../domain/services/recipeFilter";
import styles from "./ActiveFilterChips.module.css";

interface ActiveFilterChipsProps {
  filters: RecipeFilterState;
  ingredientCatalog: Map<string, CatalogIngredient>;
  onRemoveIngredient: (nameLower: string) => void;
  onRemoveHabit: (habit: HabitKey) => void;
  onClearMaxTime: () => void;
  onClearPrice: () => void;
  onClearVideoOnly: () => void;
}

export function ActiveFilterChips({
  filters,
  ingredientCatalog,
  onRemoveIngredient,
  onRemoveHabit,
  onClearMaxTime,
  onClearPrice,
  onClearVideoOnly,
}: ActiveFilterChipsProps) {
  const hasAny =
    filters.selectedIngredients.length > 0 ||
    filters.selectedHabits.length > 0 ||
    filters.maxTime !== null ||
    filters.priceLevel !== null ||
    filters.videoOnly;

  if (!hasAny) return null;

  return (
    <section className={styles.bar} aria-label="Filtres actifs">
      <div className={styles.chips}>
        {filters.selectedIngredients.map((nameLower) => {
          const ing = ingredientCatalog.get(nameLower);
          return (
            <span key={`ing-${nameLower}`} className={styles.chip}>
              {ing?.imageUrl || ing?.remoteImageUrl ? (
                <SmartImage
                  src={ing.imageUrl}
                  fallbackSrc={ing.remoteImageUrl}
                  alt=""
                  className={styles.chipImg}
                />
              ) : null}
              <span>{ing?.name || nameLower}</span>
              <button
                type="button"
                className={styles.removeBtn}
                onClick={() => onRemoveIngredient(nameLower)}
                aria-label={`Retirer ${ing?.name || nameLower}`}
              >
                ✕
              </button>
            </span>
          );
        })}

        {filters.selectedHabits.map((h) => (
          <span key={`habit-${h}`} className={styles.chip}>
            <span>{HABIT_LABELS[h] || h}</span>
            <button
              type="button"
              className={styles.removeBtn}
              onClick={() => onRemoveHabit(h)}
              aria-label={`Retirer ${HABIT_LABELS[h] || h}`}
            >
              ✕
            </button>
          </span>
        ))}

        {filters.maxTime !== null ? (
          <span className={styles.chip}>
            <span>≤ {filters.maxTime} min</span>
            <button
              type="button"
              className={styles.removeBtn}
              onClick={onClearMaxTime}
              aria-label="Retirer filtre temps"
            >
              ✕
            </button>
          </span>
        ) : null}

        {filters.priceLevel !== null ? (
          <span className={styles.chip}>
            <span>{"€".repeat(filters.priceLevel)}</span>
            <button
              type="button"
              className={styles.removeBtn}
              onClick={onClearPrice}
              aria-label="Retirer filtre prix"
            >
              ✕
            </button>
          </span>
        ) : null}

        {filters.videoOnly ? (
          <span className={styles.chip}>
            <span>Avec vidéo</span>
            <button
              type="button"
              className={styles.removeBtn}
              onClick={onClearVideoOnly}
              aria-label="Retirer filtre vidéo"
            >
              ✕
            </button>
          </span>
        ) : null}
      </div>
    </section>
  );
}
