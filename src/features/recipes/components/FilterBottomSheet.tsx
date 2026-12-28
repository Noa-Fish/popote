import { Link } from "react-router-dom";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { SmartImage } from "../../../components/ui/SmartImage";
import { formatMemberDisplayName, type HouseholdMember } from "../../../domain/models/household";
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
  myTastesActive?: boolean;
  hasMyTastesConfigured?: boolean;
  otherMembersWithTastes?: HouseholdMember[];
  householdExcludedUtensilsCount?: number;
  needsHousehold?: boolean;
  onAddIngredient: (nameLower: string) => void;
  onRemoveIngredient: (nameLower: string) => void;
  onAddExcludedIngredient: (nameLower: string) => void;
  onRemoveExcludedIngredient: (nameLower: string) => void;
  onToggleIgnoreMyTastes: () => void;
  onToggleMemberTastes: (userId: string) => void;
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
  myTastesActive = false,
  hasMyTastesConfigured = false,
  otherMembersWithTastes = [],
  householdExcludedUtensilsCount = 0,
  needsHousehold = false,
  onAddIngredient,
  onRemoveIngredient,
  onAddExcludedIngredient,
  onRemoveExcludedIngredient,
  onToggleIgnoreMyTastes,
  onToggleMemberTastes,
  onToggleHabit,
  onToggleMaxTime,
  onTogglePrice,
  onToggleVideoOnly,
  onResetAll,
}: FilterBottomSheetProps) {
  const hasAnyHouseholdTastes = hasMyTastesConfigured || otherMembersWithTastes.length > 0;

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
        <div className={styles.groupHeader}>
          <span className={styles.groupLabel}>Mes goûts &amp; foyer</span>
          <Link to="/profil" className={styles.inlineLink} onClick={onClose}>
            Modifier dans Profil
          </Link>
        </div>
        {hasAnyHouseholdTastes ? (
          <div className={styles.chipGroup}>
            {hasMyTastesConfigured ? (
              <button
                type="button"
                aria-pressed={myTastesActive}
                className={`${styles.chipOpt} ${myTastesActive ? styles.chipOptActive : ""}`}
                onClick={onToggleIgnoreMyTastes}
              >
                Mes goûts
              </button>
            ) : null}
            {otherMembersWithTastes.map((member) => {
              const active = filters.selectedMemberIds.includes(member.userId);
              const name = formatMemberDisplayName(member);
              return (
                <button
                  key={member.userId}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Appliquer les goûts de ${name}`}
                  className={`${styles.chipOpt} ${active ? styles.chipOptActive : ""}`}
                  onClick={() => onToggleMemberTastes(member.userId)}
                >
                  {name}
                </button>
              );
            })}
          </div>
        ) : (
          <p className={styles.hintText}>Aucun goût configuré pour le moment.</p>
        )}
      </div>

      {!needsHousehold ? (
        <div className={styles.equipmentRow}>
          <div className={styles.equipmentInfo}>
            <span className={styles.groupLabel}>Équipements du foyer</span>
            <span className={styles.readOnlyMeta}>
              {householdExcludedUtensilsCount > 0
                ? `${householdExcludedUtensilsCount} équipement${householdExcludedUtensilsCount > 1 ? "s" : ""} exclu${householdExcludedUtensilsCount > 1 ? "s" : ""} automatiquement`
                : "Tous les équipements activés"}
            </span>
          </div>
          <Link to="/foyer" className={styles.inlineLink} onClick={onClose}>
            Modifier dans Foyer
          </Link>
        </div>
      ) : null}

      <div className={styles.group}>
        <label htmlFor="filter-include-ingredient">Par ingrédient</label>
        <IngredientAutocomplete
          inputId="filter-include-ingredient"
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
        <label htmlFor="filter-exclude-ingredient">Ingrédients à éviter</label>
        <IngredientAutocomplete
          inputId="filter-exclude-ingredient"
          ingredientCatalog={ingredientCatalog}
          onSelect={(ing) => onAddExcludedIngredient(ing.name.toLowerCase())}
          onSubmitFreeText={(raw) => onAddExcludedIngredient(raw.toLowerCase())}
          placeholder="Exclure un ingrédient…"
        />
        {filters.excludedIngredients.length > 0 ? (
          <div className={styles.selectedChips}>
            {filters.excludedIngredients.map((nameLower) => {
              const ing = ingredientCatalog.get(nameLower);
              return (
                <span key={nameLower} className={`${styles.selChip} ${styles.selChipExcluded}`}>
                  {ing?.imageUrl || ing?.remoteImageUrl ? (
                    <SmartImage
                      src={ing.imageUrl}
                      fallbackSrc={ing.remoteImageUrl}
                      alt=""
                      className={styles.selChipImg}
                    />
                  ) : null}
                  <span>Sans {ing?.name || nameLower}</span>
                  <button
                    type="button"
                    className={styles.selChipBtn}
                    onClick={() => onRemoveExcludedIngredient(nameLower)}
                    aria-label={`Retirer l'exclusion ${ing?.name || nameLower}`}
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
        <span className={styles.groupLabelBlock}>Régimes</span>
        <div className={styles.chipGroup}>
          {(Object.entries(HABIT_LABELS) as [HabitKey, string][]).map(([key, label]) => {
            const active = filters.selectedHabits.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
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
        <span className={styles.groupLabelBlock}>Temps max</span>
        <div className={styles.chipGroup}>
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
        </div>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabelBlock}>Budget &amp; Format</span>
        <div className={styles.chipGroup}>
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
