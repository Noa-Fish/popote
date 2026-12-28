import { SmartImage } from "../../../components/ui/SmartImage";
import { formatMemberDisplayName, type HouseholdMember } from "../../../domain/models/household";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS, type RecipeFilterState } from "../../../domain/services/recipeFilter";
import styles from "./ActiveFilterChips.module.css";

interface ActiveFilterChipsProps {
  filters: RecipeFilterState;
  ingredientCatalog: Map<string, CatalogIngredient>;
  myTastesActive?: boolean;
  activeMemberTastes?: HouseholdMember[];
  onDisableMyTastes?: () => void;
  onRemoveMemberTastes?: (userId: string) => void;
  onRemoveIngredient: (nameLower: string) => void;
  onRemoveExcludedIngredient?: (nameLower: string) => void;
  onRemoveHabit: (habit: HabitKey) => void;
  onClearMaxTime: () => void;
  onClearPrice: () => void;
  onClearVideoOnly: () => void;
}

export function ActiveFilterChips({
  filters,
  ingredientCatalog,
  myTastesActive = false,
  activeMemberTastes = [],
  onDisableMyTastes,
  onRemoveMemberTastes,
  onRemoveIngredient,
  onRemoveExcludedIngredient,
  onRemoveHabit,
  onClearMaxTime,
  onClearPrice,
  onClearVideoOnly,
}: ActiveFilterChipsProps) {
  const hasAny =
    myTastesActive ||
    activeMemberTastes.length > 0 ||
    filters.selectedIngredients.length > 0 ||
    filters.excludedIngredients.length > 0 ||
    filters.selectedHabits.length > 0 ||
    filters.maxTime !== null ||
    filters.priceLevel !== null ||
    filters.videoOnly;

  if (!hasAny) return null;

  return (
    <section className={styles.bar} aria-label="Filtres actifs">
      <div className={styles.chips}>
        {myTastesActive && onDisableMyTastes ? (
          <span className={`${styles.chip} ${styles.chipTastes}`}>
            <span>Mes goûts</span>
            <button
              type="button"
              className={styles.removeBtn}
              onClick={onDisableMyTastes}
              aria-label="Désactiver mes goûts"
            >
              ✕
            </button>
          </span>
        ) : null}

        {activeMemberTastes.map((member) => {
          const name = formatMemberDisplayName(member);
          return (
            <span key={`member-${member.userId}`} className={`${styles.chip} ${styles.chipTastes}`}>
              <span>Goûts : {name}</span>
              {onRemoveMemberTastes ? (
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => onRemoveMemberTastes(member.userId)}
                  aria-label={`Retirer les goûts de ${name}`}
                >
                  ✕
                </button>
              ) : null}
            </span>
          );
        })}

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

        {filters.excludedIngredients.map((nameLower) => {
          const ing = ingredientCatalog.get(nameLower);
          return (
            <span key={`ex-${nameLower}`} className={`${styles.chip} ${styles.chipExcluded}`}>
              {ing?.imageUrl || ing?.remoteImageUrl ? (
                <SmartImage
                  src={ing.imageUrl}
                  fallbackSrc={ing.remoteImageUrl}
                  alt=""
                  className={styles.chipImg}
                />
              ) : null}
              <span>Sans {ing?.name || nameLower}</span>
              {onRemoveExcludedIngredient ? (
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => onRemoveExcludedIngredient(nameLower)}
                  aria-label={`Retirer l'exclusion ${ing?.name || nameLower}`}
                >
                  ✕
                </button>
              ) : null}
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
