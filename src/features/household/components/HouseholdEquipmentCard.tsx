import { useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "../../../components/ui/Icons";
import type { Recipe } from "../../../domain/models/recipe";
import {
  extractConfigurableEquipment,
  normalizeUtensilKey,
  PRIMARY_EQUIPMENT_KEYS,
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
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestRef = useRef<string[]>(excludedUtensils);
  const committedRef = useRef<string[]>(excludedUtensils);
  const pendingRef = useRef(0);
  const seqRef = useRef(0);

  const excludedKey = excludedUtensils.join("|");

  useEffect(() => {
    if (pendingRef.current > 0) return;
    latestRef.current = excludedUtensils;
    committedRef.current = excludedUtensils;
    setLocalExcluded(excludedUtensils);
    // Sync only when prop contents change to avoid reverting optimistic state on save completion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excludedKey]);

  const options = useMemo(() => extractConfigurableEquipment(recipes), [recipes]);
  const primaryOptions = useMemo(
    () => options.filter((o) => PRIMARY_EQUIPMENT_KEYS.has(o.key)),
    [options]
  );
  const secondaryOptions = useMemo(
    () => options.filter((o) => !PRIMARY_EQUIPMENT_KEYS.has(o.key)),
    [options]
  );
  const visibleOptions = showMore ? [...primaryOptions, ...secondaryOptions] : primaryOptions;

  const excludedKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const raw of localExcluded) {
      const key = normalizeUtensilKey(raw);
      if (key) set.add(key);
    }
    return set;
  }, [localExcluded]);

  async function handleToggleEquipment(optionKey: string) {
    if (disabled) return;
    const current = latestRef.current;
    const isCurrentlyExcluded = current.some((raw) => normalizeUtensilKey(raw) === optionKey);

    const nextExcluded = isCurrentlyExcluded
      ? current.filter((raw) => normalizeUtensilKey(raw) !== optionKey)
      : [...current.filter((raw) => normalizeUtensilKey(raw) !== optionKey), optionKey];

    latestRef.current = nextExcluded;
    setLocalExcluded(nextExcluded);
    setError(null);
    const seq = ++seqRef.current;
    pendingRef.current += 1;

    try {
      await onSave(nextExcluded);
      if (seq === seqRef.current) {
        committedRef.current = nextExcluded;
      }
    } catch (err) {
      if (seq === seqRef.current) {
        latestRef.current = committedRef.current;
        setLocalExcluded(committedRef.current);
        setError(
          err instanceof Error
            ? err.message
            : "Impossible d'enregistrer les équipements du foyer."
        );
      }
    } finally {
      pendingRef.current -= 1;
    }
  }

  return (
    <section className={styles.card} aria-labelledby="household-equipment-title">
      <div>
        <h2 id="household-equipment-title" className={styles.cardTitle}>
          Équipements de cuisine
        </h2>
        <p className={styles.meta}>
          Décochez les équipements absents : les recettes qui en dépendent seront masquées
          automatiquement.
        </p>
      </div>

      {options.length > 0 ? (
        <>
          <div className={styles.chipGroup} role="group" aria-label="Équipements disponibles">
            {visibleOptions.map((option) => {
              const hasEquipment = !excludedKeySet.has(option.key);
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={hasEquipment}
                  disabled={disabled}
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
          {secondaryOptions.length > 0 ? (
            <button
              type="button"
              className={styles.toggleMoreBtn}
              aria-expanded={showMore}
              onClick={() => setShowMore((prev) => !prev)}
            >
              {showMore ? "Voir moins" : `Voir plus (${secondaryOptions.length})`}
            </button>
          ) : null}
        </>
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
