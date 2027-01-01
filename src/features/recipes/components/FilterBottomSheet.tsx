import { useState } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { ProfileAvatar } from "../../../components/ui/ProfileAvatar";
import { SmartImage } from "../../../components/ui/SmartImage";
import { formatMemberDisplayName, type HouseholdMember } from "../../../domain/models/household";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS, type RecipeFilterState } from "../../../domain/services/recipeFilter";
import {
  DISH_TYPE_LABELS,
  DISH_TYPE_ORDER,
  type DishType,
} from "../../../domain/services/recipeThemes";
import { IngredientAutocomplete } from "./IngredientAutocomplete";
import styles from "./FilterBottomSheet.module.css";

function getShortMemberLabel(member: HouseholdMember): string {
  const first = member.firstName?.trim();
  if (first) return first;
  const full = formatMemberDisplayName(member);
  const atIndex = full.indexOf("@");
  return atIndex > 0 ? full.slice(0, atIndex) : full;
}

interface FilterBottomSheetProps {
  open: boolean;
  onClose: () => void;
  matchingCount: number;
  filters: RecipeFilterState;
  ingredientCatalog: Map<string, CatalogIngredient>;
  currentUserAvatarUrl?: string | null;
  currentUserFirstName?: string | null;
  myTastesActive?: boolean;
  hasMyTastesConfigured?: boolean;
  otherMembersWithTastes?: HouseholdMember[];
  onAddIngredient: (nameLower: string) => void;
  onRemoveIngredient: (nameLower: string) => void;
  onAddExcludedIngredient: (nameLower: string) => void;
  onRemoveExcludedIngredient: (nameLower: string) => void;
  onToggleIgnoreMyTastes: () => void;
  onToggleMemberTastes: (userId: string) => void;
  onToggleHabit: (habit: HabitKey) => void;
  onToggleDishType?: (type: DishType) => void;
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
  currentUserAvatarUrl,
  currentUserFirstName,
  myTastesActive = false,
  hasMyTastesConfigured = false,
  otherMembersWithTastes = [],
  onAddIngredient,
  onRemoveIngredient,
  onAddExcludedIngredient,
  onRemoveExcludedIngredient,
  onToggleIgnoreMyTastes,
  onToggleMemberTastes,
  onToggleHabit,
  onToggleDishType,
  onToggleMaxTime,
  onTogglePrice,
  onToggleVideoOnly,
  onResetAll,
}: FilterBottomSheetProps) {
  const [ingredientMode, setIngredientMode] = useState<"include" | "exclude">("include");
  const [showGuestDiets, setShowGuestDiets] = useState(filters.selectedHabits.length > 0);

  const includeChips = [...filters.selectedIngredients].reverse().map((nameLower) => ({
    kind: "include" as const,
    nameLower,
  }));
  const excludeChips = [...filters.excludedIngredients].reverse().map((nameLower) => ({
    kind: "exclude" as const,
    nameLower,
  }));
  const orderedIngredientChips =
    ingredientMode === "exclude"
      ? [...excludeChips, ...includeChips]
      : [...includeChips, ...excludeChips];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Filtrer"
      footer={
        <>
          <button type="button" className={styles.resetBtn} onClick={onResetAll}>
            Effacer
          </button>
          <button type="button" className={styles.applyBtn} onClick={onClose}>
            Voir {matchingCount} recette{matchingCount > 1 ? "s" : ""}
          </button>
        </>
      }
    >
      <div className={styles.group}>
        <div className={styles.groupHeader}>
          <span className={styles.groupLabel}>Goûts</span>
        </div>
        <div className={styles.memberRow}>
          {hasMyTastesConfigured ? (
            <button
              type="button"
              aria-pressed={myTastesActive}
              aria-label="Mes goûts"
              className={`${styles.memberBtn} ${myTastesActive ? styles.memberBtnActive : ""}`}
              onClick={onToggleIgnoreMyTastes}
            >
              <span className={styles.memberAvatarRing}>
                <ProfileAvatar
                  avatarUrl={currentUserAvatarUrl}
                  firstName={currentUserFirstName || "Moi"}
                  size="md"
                />
              </span>
              <span className={styles.memberName}>
                {currentUserFirstName?.trim() || "Moi"}
              </span>
            </button>
          ) : null}
          {otherMembersWithTastes.map((member) => {
            const active = filters.selectedMemberIds.includes(member.userId);
            const name = formatMemberDisplayName(member);
            const shortName = getShortMemberLabel(member);
            return (
              <button
                key={member.userId}
                type="button"
                aria-pressed={active}
                aria-label={`Appliquer les goûts de ${name}`}
                className={`${styles.memberBtn} ${active ? styles.memberBtnActive : ""}`}
                onClick={() => onToggleMemberTastes(member.userId)}
              >
                <span className={styles.memberAvatarRing}>
                  <ProfileAvatar
                    avatarUrl={member.avatarUrl}
                    firstName={shortName}
                    size="md"
                  />
                </span>
                <span className={styles.memberName}>{shortName}</span>
              </button>
            );
          })}
          <button
            type="button"
            className={styles.memberBtn}
            aria-expanded={showGuestDiets}
            aria-label="Ajouter un régime ponctuel"
            onClick={() => setShowGuestDiets((prev) => !prev)}
          >
            <span
              className={`${styles.guestAddCircle} ${showGuestDiets || filters.selectedHabits.length > 0 ? styles.guestAddCircleActive : ""}`}
            >
              {showGuestDiets ? "−" : "+"}
            </span>
            <span className={styles.memberName}>Invité</span>
          </button>
        </div>
        {showGuestDiets || filters.selectedHabits.length > 0 ? (
          <div className={styles.scrollChips} style={{ marginTop: 8 }}>
            {(Object.entries(HABIT_LABELS) as [HabitKey, string][]).map(([key, label]) => {
              const active = filters.selectedHabits.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.chipOpt} ${active ? styles.chipOptKale : ""}`}
                  onClick={() => onToggleHabit(key)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className={styles.group}>
        <div className={styles.groupHeader}>
          <label htmlFor="filter-ingredient-input" className={styles.groupLabel}>
            Ingrédients
          </label>
          <div className={styles.modeSwitch} role="group" aria-label="Mode de filtre ingrédient">
            <button
              type="button"
              aria-pressed={ingredientMode === "include"}
              className={`${styles.modeBtn} ${ingredientMode === "include" ? styles.modeBtnActive : ""}`}
              onClick={() => setIngredientMode("include")}
            >
              Avec
            </button>
            <button
              type="button"
              aria-pressed={ingredientMode === "exclude"}
              className={`${styles.modeBtn} ${ingredientMode === "exclude" ? styles.modeBtnExclude : ""}`}
              onClick={() => setIngredientMode("exclude")}
            >
              Sans
            </button>
          </div>
        </div>
        <IngredientAutocomplete
          inputId="filter-ingredient-input"
          ingredientCatalog={ingredientCatalog}
          placeholder={
            ingredientMode === "include"
              ? "Inclure un ingrédient…"
              : "Exclure un ingrédient…"
          }
          onSelect={(ing) =>
            ingredientMode === "include"
              ? onAddIngredient(ing.name.toLowerCase())
              : onAddExcludedIngredient(ing.name.toLowerCase())
          }
          onSubmitFreeText={
            ingredientMode === "exclude"
              ? (raw) => onAddExcludedIngredient(raw.toLowerCase())
              : undefined
          }
        />
        {orderedIngredientChips.length > 0 ? (
          <div className={styles.scrollChips}>
            {orderedIngredientChips.map(({ kind, nameLower }) => {
              const ing = ingredientCatalog.get(nameLower);
              const isExcluded = kind === "exclude";
              return (
                <span
                  key={`${kind}-${nameLower}`}
                  className={`${styles.selChip} ${isExcluded ? styles.selChipExcluded : ""}`}
                >
                  {ing?.imageUrl || ing?.remoteImageUrl ? (
                    <SmartImage
                      src={ing.imageUrl}
                      fallbackSrc={ing.remoteImageUrl}
                      alt=""
                      className={styles.selChipImg}
                    />
                  ) : null}
                  <span>{isExcluded ? `Sans ${ing?.name || nameLower}` : ing?.name || nameLower}</span>
                  <button
                    type="button"
                    className={styles.selChipBtn}
                    onClick={() =>
                      isExcluded
                        ? onRemoveExcludedIngredient(nameLower)
                        : onRemoveIngredient(nameLower)
                    }
                    aria-label={
                      isExcluded
                        ? `Retirer l'exclusion ${ing?.name || nameLower}`
                        : `Retirer ${ing?.name || nameLower}`
                    }
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      {onToggleDishType ? (
        <div className={styles.group}>
          <span className={styles.groupLabelBlock}>Type de plat</span>
          <div className={styles.scrollChips}>
            {DISH_TYPE_ORDER.map((type) => {
              const active = filters.dishTypes.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                  onClick={() => onToggleDishType(type)}
                >
                  {DISH_TYPE_LABELS[type]}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className={styles.group}>
        <span className={styles.groupLabelBlock}>Temps, budget &amp; vidéo</span>
        <div className={styles.scrollChips}>
          {[20, 35].map((mins) => {
            const active = filters.maxTime === mins;
            return (
              <button
                key={mins}
                type="button"
                aria-pressed={active}
                className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                onClick={() => onToggleMaxTime(mins)}
              >
                ≤ {mins} min
              </button>
            );
          })}
          {[1, 2, 3].map((p) => {
            const active = filters.priceLevel === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                onClick={() => onTogglePrice(p)}
              >
                {"€".repeat(p)}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={filters.videoOnly}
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
