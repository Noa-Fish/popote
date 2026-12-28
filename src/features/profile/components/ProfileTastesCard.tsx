import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRightIcon } from "../../../components/ui/Icons";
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
  const [error, setError] = useState<string | null>(null);
  const latestRef = useRef<UserTastes>({ dietHabits, excludedIngredients });
  const committedRef = useRef<UserTastes>({ dietHabits, excludedIngredients });
  const pendingRef = useRef(0);
  const seqRef = useRef(0);

  const habitsKey = dietHabits.join("|");
  const excludedKey = excludedIngredients.join("|");

  useEffect(() => {
    if (pendingRef.current > 0) return;
    const synced = { dietHabits, excludedIngredients };
    latestRef.current = synced;
    committedRef.current = synced;
    setLocalHabits(dietHabits);
    setLocalExcluded(excludedIngredients);
    // Sync only when prop contents change to avoid reverting optimistic state on save completion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitsKey, excludedKey]);

  async function persist(next: UserTastes) {
    latestRef.current = next;
    setLocalHabits(next.dietHabits);
    setLocalExcluded(next.excludedIngredients);
    setError(null);
    const seq = ++seqRef.current;
    pendingRef.current += 1;

    try {
      await onSave(next);
      if (seq === seqRef.current) {
        committedRef.current = next;
      }
    } catch (err) {
      if (seq === seqRef.current) {
        latestRef.current = committedRef.current;
        setLocalHabits(committedRef.current.dietHabits);
        setLocalExcluded(committedRef.current.excludedIngredients);
        setError(
          err instanceof Error ? err.message : "Impossible d'enregistrer vos goûts pour le moment."
        );
      }
    } finally {
      pendingRef.current -= 1;
    }
  }

  function handleAddExcluded(rawName: string) {
    if (disabled) return;
    const current = latestRef.current;
    const trimmed = rawName.trim().slice(0, 80);
    const key = normalizeText(trimmed);
    if (!key) return;
    const alreadyPresent = current.excludedIngredients.some((item) => normalizeText(item) === key);
    if (alreadyPresent) return;
    void persist({
      dietHabits: current.dietHabits,
      excludedIngredients: [...current.excludedIngredients, trimmed],
    });
  }

  function handleRemoveExcluded(target: string) {
    if (disabled) return;
    const current = latestRef.current;
    const targetKey = normalizeText(target);
    const nextExcluded = current.excludedIngredients.filter(
      (item) => normalizeText(item) !== targetKey
    );
    void persist({ dietHabits: current.dietHabits, excludedIngredients: nextExcluded });
  }

  const dietsSummary =
    localHabits.length === 0
      ? "Aucun régime"
      : localHabits.map((h) => HABIT_LABELS[h]).join(", ");

  return (
    <section className={styles.card} aria-labelledby="profile-tastes-title">
      <div>
        <h2 id="profile-tastes-title" className={styles.cardTitle}>
          Mes goûts &amp; allergies
        </h2>
        <p className={styles.meta}>
          Appliqués automatiquement dans le catalogue (désactivables dans Filtres).
        </p>
      </div>

      <Link to="/profil/regimes" className={styles.shortcutRow}>
        <span className={styles.shortcutText}>
          <span className={styles.shortcutTitle}>Régimes alimentaires</span>
          <span className={styles.shortcutMeta}>{dietsSummary}</span>
        </span>
        <ChevronRightIcon className={styles.shortcutChevron} />
      </Link>

      <div className={styles.section}>
        <label htmlFor="profile-excluded-ingredient" className={styles.sectionLabel}>
          Ingrédients à éviter / allergies
        </label>
        <IngredientAutocomplete
          inputId="profile-excluded-ingredient"
          ingredientCatalog={ingredientCatalog}
          disabled={disabled}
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
                    disabled={disabled}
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
