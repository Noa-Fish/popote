import { useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "../../../components/ui/Icons";
import type { Recipe } from "../../../domain/models/recipe";
import {
  extractConfigurableEquipment,
  normalizeUtensilKey,
} from "../../../domain/services/equipmentService";
import styles from "./HouseholdEquipmentCard.module.css";

export interface HouseholdEquipmentCardProps {
  recipes: Recipe[];
  excludedUtensils: string[];
  disabled?: boolean;
  onSave: (nextExcluded: string[]) => Promise<void>;
}

export function HouseholdEquipmentCard({
  recipes,
  excludedUtensils,
  disabled = false,
  onSave,
}: HouseholdEquipmentCardProps) {
  const [localExcluded, setLocalExcluded] = useState<string[]>(excludedUtensils);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const excludedKey = excludedUtensils.join("|");

  useEffect(() => {
    setLocalExcluded(excludedUtensils);
    // Sync only when prop contents change to avoid reverting optimistic state on save completion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excludedKey]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const options = useMemo(() => extractConfigurableEquipment(recipes), [recipes]);

  const excludedKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const raw of localExcluded) {
      const key = normalizeUtensilKey(raw);
      if (key) set.add(key);
    }
    return set;
  }, [localExcluded]);

  const controlsDisabled = disabled || saving;

  async function handleToggleEquipment(optionKey: string) {
    if (controlsDisabled) return;
    const prevExcluded = localExcluded;
    const isCurrentlyExcluded = excludedKeySet.has(optionKey);

    const nextExcluded = isCurrentlyExcluded
      ? localExcluded.filter((raw) => normalizeUtensilKey(raw) !== optionKey)
      : [...localExcluded.filter((raw) => normalizeUtensilKey(raw) !== optionKey), optionKey];

    setLocalExcluded(nextExcluded);
    setSaving(true);
    setSavedNotice(false);
    setError(null);

    try {
      await onSave(nextExcluded);
      setSavedNotice(true);
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(() => {
        savedTimerRef.current = null;
        setSavedNotice(false);
      }, 2000);
    } catch (err) {
      setLocalExcluded(prevExcluded);
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer les équipements du foyer."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="household-equipment-title">
      <div className={styles.cardHead}>
        <div>
          <h2 id="household-equipment-title" className={styles.cardTitle}>
            Équipements de cuisine
          </h2>
          <p className={styles.meta}>
            Décochez les équipements absents : les recettes qui en dépendent seront masquées
            automatiquement.
          </p>
        </div>
        <span className={styles.statusSlot} aria-live="polite">
          {saving ? "Enregistrement…" : savedNotice ? "Enregistré" : ""}
        </span>
      </div>

      {options.length > 0 ? (
        <div className={styles.chipGroup} role="group" aria-label="Équipements disponibles">
          {options.map((option) => {
            const hasEquipment = !excludedKeySet.has(option.key);
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={hasEquipment}
                disabled={controlsDisabled}
                className={`${styles.chip} ${hasEquipment ? styles.chipOn : styles.chipOff}`}
                onClick={() => void handleToggleEquipment(option.key)}
              >
                {hasEquipment ? (
                  <CheckIcon className={styles.chipIcon} />
                ) : (
                  <span className={styles.offMark} aria-hidden="true">
                    ✕
                  </span>
                )}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className={styles.emptyHint}>
          Les équipements apparaîtront dès que le catalogue de recettes sera chargé.
        </p>
      )}

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
