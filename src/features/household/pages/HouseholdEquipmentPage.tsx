import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckIcon, ChevronLeftIcon } from "../../../components/ui/Icons";
import { EquipmentPreferenceIcon } from "../../../components/ui/PreferenceIcons";
import { PreferenceTilesSkeleton } from "../../../components/ui/Skeleton";
import styles from "../../../components/ui/PreferenceTilePage.module.css";
import {
  extractConfigurableEquipment,
  normalizeUtensilKey,
  PRIMARY_EQUIPMENT_KEYS,
} from "../../../domain/services/equipmentService";
import { useHousehold } from "../HouseholdContext";

const BAKEWARE_KEYS = new Set([
  "plat a gratin",
  "plat a tarte",
  "moule a manque",
  "moule a cake",
  "moule a glaces",
  "ramequin",
  "plat a four rond",
  "plat a tourte",
  "rouleau a patisserie",
  "fait-tout",
]);

export function HouseholdEquipmentPage() {
  const {
    activeHousehold,
    recipes,
    needsHousehold,
    isOnline,
    isLoading = false,
    updateHouseholdEquipment,
  } = useHousehold();

  const excludedUtensils = activeHousehold.excludedUtensils ?? [];
  const disabled = !isOnline || needsHousehold;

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
  const bakewareOptions = useMemo(
    () =>
      options.filter((o) => !PRIMARY_EQUIPMENT_KEYS.has(o.key) && BAKEWARE_KEYS.has(o.key)),
    [options]
  );
  const otherOptions = useMemo(
    () =>
      options.filter((o) => !PRIMARY_EQUIPMENT_KEYS.has(o.key) && !BAKEWARE_KEYS.has(o.key)),
    [options]
  );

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
      await updateHouseholdEquipment(nextExcluded);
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
    <main id="main-content" className={`container ${styles.page}`}>
      <Link to="/foyer" className={styles.backLink}>
        <ChevronLeftIcon className={styles.backIcon} />
        <span>Foyer</span>
      </Link>

      <header className={styles.header}>
        <h1 className={styles.title}>Équipements de cuisine</h1>
        <p className={styles.subtitle}>
          Sélectionnez vos appareils : les recettes nécessitant un équipement absent seront
          masquées automatiquement.
        </p>
      </header>

      {isLoading && recipes.length === 0 ? (
        <PreferenceTilesSkeleton />
      ) : options.length > 0 ? (
        <>
          <section className={styles.groupSection} aria-label="Appareils principaux">
            <h2 className={styles.groupTitle}>Appareils principaux</h2>
            <div className={styles.tileGrid}>
              {primaryOptions.map((option) => {
                const hasEquipment = !excludedKeySet.has(option.key);
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={hasEquipment}
                    disabled={disabled}
                    className={`${styles.tile} ${hasEquipment ? styles.tileActiveKale : ""}`}
                    onClick={() => void handleToggleEquipment(option.key)}
                  >
                    <EquipmentPreferenceIcon
                      equipmentKey={option.key}
                      className={styles.tileIcon}
                    />
                    <span className={styles.tileLabel}>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {bakewareOptions.length + otherOptions.length > 0 ? (
            <button
              type="button"
              className={styles.moreBtn}
              aria-expanded={showMore}
              onClick={() => setShowMore((prev) => !prev)}
            >
              {showMore
                ? "Voir moins"
                : `Voir plus (${bakewareOptions.length + otherOptions.length})`}
            </button>
          ) : null}

          {showMore && bakewareOptions.length > 0 ? (
            <section className={styles.groupSection} aria-label="Plats et moules">
              <h2 className={styles.groupTitle}>Plats &amp; moules</h2>
              <div className={styles.chipGroup}>
                {bakewareOptions.map((option) => {
                  const hasEquipment = !excludedKeySet.has(option.key);
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={hasEquipment}
                      disabled={disabled}
                      className={`${styles.chip} ${hasEquipment ? styles.chipOnKale : styles.chipOff}`}
                      onClick={() => void handleToggleEquipment(option.key)}
                    >
                      {hasEquipment ? (
                        <CheckIcon className={styles.chipIcon} />
                      ) : (
                        <span aria-hidden="true">✕</span>
                      )}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {showMore && otherOptions.length > 0 ? (
            <section className={styles.groupSection} aria-label="Autres petits appareils">
              <h2 className={styles.groupTitle}>Autres petits appareils</h2>
              <div className={styles.chipGroup}>
                {otherOptions.map((option) => {
                  const hasEquipment = !excludedKeySet.has(option.key);
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={hasEquipment}
                      disabled={disabled}
                      className={`${styles.chip} ${hasEquipment ? styles.chipOnKale : styles.chipOff}`}
                      onClick={() => void handleToggleEquipment(option.key)}
                    >
                      {hasEquipment ? (
                        <CheckIcon className={styles.chipIcon} />
                      ) : (
                        <span aria-hidden="true">✕</span>
                      )}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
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
    </main>
  );
}
