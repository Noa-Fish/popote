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
        <span className={`${styles.bar} ${styles.b1} ${active >= 1 ? styles.on : ""}`} />
        <span className={`${styles.bar} ${styles.b2} ${active >= 2 ? styles.on : ""}`} />
        <span className={`${styles.bar} ${styles.b3} ${active >= 3 ? styles.on : ""}`} />
      </div>
    </div>
  );
}
