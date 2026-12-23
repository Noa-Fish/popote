import { MonitorIcon, SmartphoneIcon, TabletIcon } from "../../../components/ui/Icons";
import { usePwa } from "../PwaContext";
import styles from "./PwaInstallBanner.module.css";

export function PwaInstallBanner() {
  const { isStandalone, deviceKind, bannerDismissed, openInstallSheet, dismissBanner } = usePwa();

  if (isStandalone || bannerDismissed) return null;

  const DeviceIcon =
    deviceKind === "desktop"
      ? MonitorIcon
      : deviceKind === "tablet"
        ? TabletIcon
        : SmartphoneIcon;

  return (
    <aside className={styles.banner} aria-label="Installer Popote">
      <span className={styles.iconWrap} aria-hidden="true">
        <DeviceIcon className={styles.icon} />
      </span>
      <p className={styles.text}>Installer Popote sur votre écran d&apos;accueil</p>
      <div className={styles.actions}>
        <button type="button" className={styles.ctaBtn} onClick={openInstallSheet}>
          Voir
        </button>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={dismissBanner}
          aria-label="Masquer la suggestion d'installation"
        >
          ✕
        </button>
      </div>
    </aside>
  );
}
