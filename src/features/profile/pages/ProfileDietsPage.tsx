import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useOnlineStatus } from "../../../app/useOnlineStatus";
import { ChevronLeftIcon } from "../../../components/ui/Icons";
import { DietPreferenceIcon } from "../../../components/ui/PreferenceIcons";
import { PreferenceTilesSkeleton } from "../../../components/ui/Skeleton";
import styles from "../../../components/ui/PreferenceTilePage.module.css";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { UserTastes } from "../../../domain/models/preferences";
import type { HabitKey } from "../../../domain/models/recipe";
import { HABIT_LABELS } from "../../../domain/services/recipeFilter";
import { normalizeText } from "../../../domain/services/textNormalizer";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../../household/HouseholdContext";
import { IngredientAutocomplete } from "../../recipes/components/IngredientAutocomplete";
import { useProfile } from "../ProfileContext";

const DIET_ORDER: HabitKey[] = [
  "dairyFree",
  "glutenFree",
  "porkless",
  "vegan",
  "vegetarian",
  "pescatarian",
];

export function ProfileDietsPage() {
  const { user } = useAuth();
  const { profile, isProfileLoading = false, updateTastes } = useProfile();
  const { ingredientCatalog } = useHousehold();
  const isOnline = useOnlineStatus();

  const dietHabits = profile?.dietHabits ?? [];
  const excludedIngredients = profile?.excludedIngredients ?? [];
  const disabled = !isOnline || !user;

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
      await updateTastes(next);
      if (seq === seqRef.current) {
        committedRef.current = next;
      }
    } catch (err) {
      if (seq === seqRef.current) {
        latestRef.current = committedRef.current;
        setLocalHabits(committedRef.current.dietHabits);
        setLocalExcluded(committedRef.current.excludedIngredients);
        setError(
          err instanceof Error
            ? err.message
            : "Impossible d'enregistrer vos goûts pour le moment."
        );
      }
    } finally {
      pendingRef.current -= 1;
    }
  }

  function handleToggleHabit(habit: HabitKey) {
    if (disabled) return;
    const current = latestRef.current;
    const exists = current.dietHabits.includes(habit);
    const nextHabits = exists
      ? current.dietHabits.filter((h) => h !== habit)
      : [...current.dietHabits, habit];
    void persist({ dietHabits: nextHabits, excludedIngredients: current.excludedIngredients });
  }

  function handleAddExcluded(rawName: string) {
    if (disabled) return;
    const current = latestRef.current;
    const trimmed = rawName.trim().slice(0, 80);
    const key = normalizeText(trimmed);
    if (!key) return;
    if (current.excludedIngredients.some((item) => normalizeText(item) === key)) return;
    void persist({
      dietHabits: current.dietHabits,
      excludedIngredients: [...current.excludedIngredients, trimmed],
    });
  }

  function handleRemoveExcluded(target: string) {
    if (disabled) return;
    const current = latestRef.current;
    const targetKey = normalizeText(target);
    void persist({
      dietHabits: current.dietHabits,
      excludedIngredients: current.excludedIngredients.filter(
        (item) => normalizeText(item) !== targetKey
      ),
    });
  }

  return (
    <main id="main-content" className={`container ${styles.page}`}>
      <Link to="/profil" className={styles.backLink}>
        <ChevronLeftIcon className={styles.backIcon} />
        <span>Profil</span>
      </Link>

      <header className={styles.header}>
        <h1 className={styles.title}>Mes goûts &amp; allergies</h1>
      </header>

      <section className={styles.groupSection} aria-label="Régimes alimentaires">
        <h2 className={styles.groupTitle}>Régimes alimentaires</h2>
        {user && isProfileLoading && !profile ? (
          <PreferenceTilesSkeleton />
        ) : (
        <div className={styles.tileGrid}>
          {DIET_ORDER.map((key) => {
            const active = localHabits.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                className={`${styles.tile} ${active ? styles.tileActiveKale : ""}`}
                onClick={() => handleToggleHabit(key)}
              >
                <DietPreferenceIcon habit={key} className={styles.tileIcon} />
                <span className={styles.tileLabel}>{HABIT_LABELS[key]}</span>
              </button>
            );
          })}
        </div>
        )}
      </section>

      <section className={styles.groupSection} aria-label="Ingrédients à éviter et allergies">
        <label htmlFor="profile-excluded-ingredient" className={styles.groupTitle}>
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
          <div className={styles.chipGroup}>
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
                    className={styles.excludedRemoveBtn}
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
      </section>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </main>
  );
}
