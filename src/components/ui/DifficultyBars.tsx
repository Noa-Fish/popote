import styles from "./DifficultyBars.module.css";

export function formatDifficultyLabel(level?: number | null): string {
  if (level === 2) return "Facile";
  if (level === 3) return "Moyen";
  return "Très facile";
}

export function DifficultyBars({ level }: { level?: number | null }) {
  const active = Math.max(1, Math.min(3, level || 1));
  return (
    <div className={styles.wrap}>
      <span>{formatDifficultyLabel(level)}</span>
      <div className={styles.bars} aria-hidden="true">
        {[styles.b1, styles.b2, styles.b3].map((sizeClass, idx) => (
          <span
            key={sizeClass}
            className={`${styles.bar} ${sizeClass} ${active >= idx + 1 ? styles.on : ""}`}
          />
        ))}
      </div>
    </div>
  );
}
