import styles from "./OfflineBanner.module.css";

interface OfflineBannerProps {
  isOnline: boolean;
}

export function OfflineBanner({ isOnline }: OfflineBannerProps) {
  if (isOnline) return null;

  return (
    <div className={styles.banner} role="status" aria-live="polite">
      Mode hors ligne — consultation uniquement
    </div>
  );
}
