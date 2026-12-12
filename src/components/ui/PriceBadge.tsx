import styles from "./PriceBadge.module.css";

interface PriceBadgeProps {
  level?: number | null;
  className?: string;
}

export function PriceBadge({ level, className }: PriceBadgeProps) {
  const clamped = Math.max(1, Math.min(3, level || 1));
  return (
    <span
      className={`${styles.priceBadge} ${className ?? ""}`}
      aria-label={`Niveau de prix ${clamped} sur 3`}
    >
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= clamped ? undefined : styles.dim}>
          €
        </span>
      ))}
    </span>
  );
}
