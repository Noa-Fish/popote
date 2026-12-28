import { useEffect, useRef, useState } from "react";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import type { UserTastes } from "../../../domain/models/preferences";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS } from "../../../domain/services/recipeFilter";
import { normalizeText } from "../../../domain/services/textNormalizer";
import { IngredientAutocomplete } from "../../recipes/components/IngredientAutocomplete";
import styles from "./ProfileTastesCard.module.css";

export interface ProfileTastesCardProps {
  dietHabits: HabitKey[];
  excludedIngredients: string[];
  ingredientCatalog: Map<string, CatalogIngredient>;
  disabled?: boolean;
  onSave: (next: UserTastes) => Promise<void>;
}

export function ProfileTastesCard({
  dietHabits,
  excludedIngredients,
  ingredientCatalog,
  disabled = false,
  onSave,
}: ProfileTastesCardProps) {
  const [localHabits, setLocalHabits] = useState<HabitKey[]>(dietHabits);
  const [localExcluded, setLocalExcluded] = useState<string[]>(excludedIngredients);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const habitsKey = dietHabits.join("|");
  const excludedKey = excludedIngredients.join("|");

  useEffect(() => {
    setLocalHabits(dietHabits);
    setLocalExcluded(excludedIngredients);
    // Sync only when prop contents change to avoid reverting optimistic state on save completion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitsKey, excludedKey]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const controlsDisabled = disabled || saving;

  async function persist(next: UserTastes) {
    const prevHabits = localHabits;
    const prevExcluded = localExcluded;
    setLocalHabits(next.dietHabits);
    setLocalExcluded(next.excludedIngredients);
    setSaving(true);
    setSavedNotice(false);
    setError(null);

    try {
      await onSave(next);
      setSavedNotice(true);
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(() => {
        savedTimerRef.current = null;
        setSavedNotice(false);
      }, 2000);
    } catch (err) {
      setLocalHabits(prevHabits);
      setLocalExcluded(prevExcluded);
      setError(
        err instanceof Error ? err.message : "Impossible d'enregistrer vos goûts pour le moment."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleToggleHabit(habit: HabitKey) {
    if (controlsDisabled) return;
    const exists = localHabits.includes(habit);
    const nextHabits = exists
      ? localHabits.filter((h) => h !== habit)
      : [...localHabits, habit];
    void persist({ dietHabits: nextHabits, excludedIngredients: localExcluded });
  }

  function handleAddExcluded(rawName: string) {
    if (controlsDisabled) return;
    const trimmed = rawName.trim().slice(0, 80);
    const key = normalizeText(trimmed);
    if (!key) return;
    const alreadyPresent = localExcluded.some((item) => normalizeText(item) === key);
    if (alreadyPresent) return;
    void persist({
      dietHabits: localHabits,
      excludedIngredients: [...localExcluded, trimmed],
    });
  }

  function handleRemoveExcluded(target: string) {
    if (controlsDisabled) return;
    const targetKey = normalizeText(target);
    const nextExcluded = localExcluded.filter((item) => normalizeText(item) !== targetKey);
    void persist({ dietHabits: localHabits, excludedIngredients: nextExcluded });
  }

  return (
    <section className={styles.card} aria-labelledby="profile-tastes-title">
      <div className={styles.cardHead}>
        <div>
          <h2 id="profile-tastes-title" className={styles.cardTitle}>
            Mes goûts &amp; allergies
          </h2>
          <p className={styles.meta}>
            Appliqués automatiquement dans le catalogue (désactivables dans Filtres).
          </p>
        </div>
        <span className={styles.statusSlot} aria-live="polite">
          {saving ? "Enregistrement…" : savedNotice ? "Enregistré" : ""}
        </span>
      </div>

      <div className={styles.section}>
        <span className={styles.sectionLabel}>Régimes alimentaires</span>
        <div className={styles.chipGroup}>
          {(Object.entries(HABIT_LABELS) as [HabitKey, string][]).map(([key, label]) => {
            const active = localHabits.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                disabled={controlsDisabled}
                className={`${styles.chip} ${active ? styles.chipActive : ""}`}
                onClick={() => handleToggleHabit(key)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.section}>
        <label htmlFor="profile-excluded-ingredient" className={styles.sectionLabel}>
          Ingrédients à éviter / allergies
        </label>
        <IngredientAutocomplete
          inputId="profile-excluded-ingredient"
          ingredientCatalog={ingredientCatalog}
          disabled={controlsDisabled}
          onSelect={(ing) => handleAddExcluded(ing.name)}
          onSubmitFreeText={handleAddExcluded}
          placeholder="Ex. Arachide, coriandre…"
        />

        {localExcluded.length > 0 ? (
          <div className={styles.excludedChips}>
            {localExcluded.map((item) => {
              const ing = ingredientCatalog.get(item.toLowerCase());
              return (
                <span key={normalizeText(item)} className={styles.excludedChip}>
                  {ing?.imageUrl || ing?.remoteImageUrl ? (
                    <SmartImage
                      src={ing.imageUrl}
                      fallbackSrc={ing.remoteImageUrl}
                      alt=""
                      className={styles.excludedChipImg}
                    />
                  ) : null}
                  <span>{ing?.name || item}</span>
                  <button
                    type="button"
                    className={styles.removeBtn}
                    disabled={controlsDisabled}
                    onClick={() => handleRemoveExcluded(item)}
                    aria-label={`Retirer ${ing?.name || item}`}
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className={styles.emptyHint}>Aucun ingrédient exclu.</p>
        )}
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
