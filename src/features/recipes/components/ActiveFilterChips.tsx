import { ProfileAvatar } from "../../../components/ui/ProfileAvatar";
import { SmartImage } from "../../../components/ui/SmartImage";
import { formatMemberDisplayName, type HouseholdMember } from "../../../domain/models/household";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS, type RecipeFilterState } from "../../../domain/services/recipeFilter";
import {
  DISH_TYPE_LABELS,
  getThemeLabel,
  type DishType,
} from "../../../domain/services/recipeThemes";
import styles from "./ActiveFilterChips.module.css";

interface ActiveFilterChipsProps {
  filters: RecipeFilterState;
  ingredientCatalog: Map<string, CatalogIngredient>;
  currentUserAvatarUrl?: string | null;
  currentUserFirstName?: string | null;
  myTastesActive?: boolean;
  activeMemberTastes?: HouseholdMember[];
  onDisableMyTastes?: () => void;
  onRemoveMemberTastes?: (userId: string) => void;
  onRemoveIngredient: (nameLower: string) => void;
  onRemoveExcludedIngredient?: (nameLower: string) => void;
  onRemoveHabit: (habit: HabitKey) => void;
  onToggleDishType?: (type: DishType) => void;
  themeLabel?: string;
  onClearTheme?: () => void;
  onClearMaxTime: () => void;
  onClearPrice: () => void;
  onClearVideoOnly: () => void;
}

export function ActiveFilterChips({
  filters,
  ingredientCatalog,
  currentUserAvatarUrl,
  currentUserFirstName,
  myTastesActive = false,
  activeMemberTastes = [],
  onDisableMyTastes,
  onRemoveMemberTastes,
  onRemoveIngredient,
  onRemoveExcludedIngredient,
  onRemoveHabit,
  onToggleDishType,
  themeLabel,
  onClearTheme,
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
    filters.dishTypes.length > 0 ||
    filters.theme !== null ||
    filters.maxTime !== null ||
    filters.priceLevel !== null ||
    filters.videoOnly;

  if (!hasAny) return null;

  return (
    <section className={styles.bar} aria-label="Filtres actifs">
      <div className={styles.chips}>
        {myTastesActive && onDisableMyTastes ? (
          <button
            type="button"
            className={styles.avatarChipBtn}
            onClick={onDisableMyTastes}
            title={currentUserFirstName?.trim() || "Mes goûts"}
            aria-label="Désactiver mes goûts"
          >
            <ProfileAvatar
              avatarUrl={currentUserAvatarUrl}
              firstName={currentUserFirstName || "Moi"}
              size="sm"
            />
          </button>
        ) : null}

        {activeMemberTastes.map((member) => {
          const name = formatMemberDisplayName(member);
          return onRemoveMemberTastes ? (
            <button
              key={`member-${member.userId}`}
              type="button"
              className={styles.avatarChipBtn}
              onClick={() => onRemoveMemberTastes(member.userId)}
              title={name}
              aria-label={`Retirer les goûts de ${name}`}
            >
              <ProfileAvatar
                avatarUrl={member.avatarUrl}
                firstName={member.firstName || name}
                size="sm"
              />
            </button>
          ) : (
            <span
              key={`member-${member.userId}`}
              className={styles.avatarChipBtn}
              title={name}
            >
              <ProfileAvatar
                avatarUrl={member.avatarUrl}
                firstName={member.firstName || name}
                size="sm"
              />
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

        {filters.theme !== null ? (
          <span className={styles.chip}>
            <span>{themeLabel ?? getThemeLabel(filters.theme)}</span>
            {onClearTheme ? (
              <button
                type="button"
                className={styles.removeBtn}
                onClick={onClearTheme}
                aria-label={`Retirer le thème ${themeLabel ?? getThemeLabel(filters.theme)}`}
              >
                ✕
              </button>
            ) : null}
          </span>
        ) : null}

        {filters.dishTypes.map((type) => (
          <span key={`dish-${type}`} className={styles.chip}>
            <span>{DISH_TYPE_LABELS[type]}</span>
            {onToggleDishType ? (
              <button
                type="button"
                className={styles.removeBtn}
                onClick={() => onToggleDishType(type)}
                aria-label={`Retirer ${DISH_TYPE_LABELS[type]}`}
              >
                ✕
              </button>
            ) : null}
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
