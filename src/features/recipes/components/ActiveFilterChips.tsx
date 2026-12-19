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

interface FilterChipProps {
  label: string;
  removeLabel?: string;
  imageUrl?: string;
  remoteImageUrl?: string;
  onRemove: () => void;
}

function FilterChip({
  label,
  removeLabel,
  imageUrl,
  remoteImageUrl,
  onRemove,
}: FilterChipProps) {
  return (
    <span className={styles.chip}>
      {imageUrl || remoteImageUrl ? (
        <SmartImage
          src={imageUrl}
          fallbackSrc={remoteImageUrl}
          alt=""
          className={styles.chipImg}
        />
      ) : null}
      <span>{label}</span>
      <button
        type="button"
        className={styles.removeBtn}
        onClick={onRemove}
        aria-label={removeLabel ?? `Retirer ${label}`}
      >
        ✕
      </button>
    </span>
  );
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
            <FilterChip
              key={`ing-${nameLower}`}
              label={ing?.name || nameLower}
              imageUrl={ing?.imageUrl}
              remoteImageUrl={ing?.remoteImageUrl}
              onRemove={() => onRemoveIngredient(nameLower)}
            />
          );
        })}

        {filters.selectedHabits.map((h) => (
          <FilterChip
            key={`habit-${h}`}
            label={HABIT_LABELS[h] || h}
            onRemove={() => onRemoveHabit(h)}
          />
        ))}

        {filters.maxTime !== null ? (
          <FilterChip
            label={`≤ ${filters.maxTime} min`}
            removeLabel="Retirer filtre temps"
            onRemove={onClearMaxTime}
          />
        ) : null}

        {filters.priceLevel !== null ? (
          <FilterChip
            label={"€".repeat(filters.priceLevel)}
            removeLabel="Retirer filtre prix"
            onRemove={onClearPrice}
          />
        ) : null}

        {filters.videoOnly ? (
          <FilterChip
            label="Avec vidéo"
            removeLabel="Retirer filtre vidéo"
            onRemove={onClearVideoOnly}
          />
        ) : null}
      </div>
    </section>
  );
}
