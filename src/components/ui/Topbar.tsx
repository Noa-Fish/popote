import { Link, useLocation } from "react-router-dom";
import type { SyncStatus } from "../../storage/contracts";
import styles from "./Topbar.module.css";

interface TopbarProps {
  recipeCount: number;
  stockCount: number;
  syncStatus?: SyncStatus;
  onSyncNow?: () => void;
  onOpenCatalogModal: () => void;
}

function getSyncPillInfo(syncStatus?: SyncStatus): {
  label: string;
  tone: "local" | "synced" | "syncing" | "pending" | "offline" | "error";
  title: string;
} {
  if (!syncStatus || syncStatus.mode === "local") {
    return {
      label: "Local",
      tone: "local",
      title: "Stockage local uniquement (IndexedDB)",
    };
  }
  switch (syncStatus.state) {
    case "syncing":
      return {
        label: "Sync…",
        tone: "syncing",
        title: "Synchronisation avec Supabase en cours",
      };
    case "offline":
      return {
        label:
          syncStatus.pendingCount > 0
            ? `Hors ligne (${syncStatus.pendingCount})`
            : "Hors ligne",
        tone: "offline",
        title: "Mode hors ligne — les modifications seront synchronisées au retour du réseau",
      };
    case "pending":
      return {
        label: `En attente (${syncStatus.pendingCount})`,
        tone: "pending",
        title: "Modifications en attente de synchronisation",
      };
    case "error":
      return {
        label: "Sync erreur",
        tone: "error",
        title: syncStatus.lastError ?? "Erreur de synchronisation — cliquer pour réessayer",
      };
    case "synced":
    default:
      return {
        label: "Sync OK",
        tone: "synced",
        title: syncStatus.lastSyncedAt
          ? `Synchronisé (${new Date(syncStatus.lastSyncedAt).toLocaleTimeString("fr-FR")})`
          : "Synchronisé avec Supabase",
      };
  }
}

export function Topbar({
  recipeCount,
  stockCount,
  syncStatus,
  onSyncNow,
  onOpenCatalogModal,
}: TopbarProps) {
  const { pathname } = useLocation();
  const isRecipesRoute = pathname === "/" || pathname.startsWith("/recettes/");
  const isStockRoute = pathname === "/stock";
  const pill = getSyncPillInfo(syncStatus);
  const isHybrid = syncStatus?.mode === "hybrid";

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <div className={styles.brandGroup}>
          <Link to="/" className={styles.brand} aria-label="Accueil Popote">
            <img
              src="/brand/popote-favicon.svg"
              alt=""
              className={styles.brandIcon}
              width={28}
              height={28}
            />
            <span className={styles.brandWordmark}>popote</span>
          </Link>

          <button
            type="button"
            className={`${styles.syncPill} ${styles[`sync_${pill.tone}`]}`}
            onClick={isHybrid ? onSyncNow : undefined}
            disabled={!isHybrid}
            title={pill.title}
            aria-label={`Statut de synchronisation : ${pill.label}`}
          >
            <span className={styles.syncDot} aria-hidden="true" />
            <span>{pill.label}</span>
          </button>
        </div>

        <nav className={styles.navTabs} aria-label="Navigation principale">
          <Link
            to="/"
            className={`${styles.navTab} ${isRecipesRoute ? styles.navTabActive : ""}`}
          >
            Recettes
          </Link>
          <Link
            to="/stock"
            className={`${styles.navTab} ${isStockRoute ? styles.navTabActive : ""}`}
          >
            <span>Stock</span>
            {stockCount > 0 ? <span className={styles.navCount}>{stockCount}</span> : null}
          </Link>
          <button
            type="button"
            className={styles.navTab}
            onClick={onOpenCatalogModal}
          >
            <span>Catalogue</span>
            {recipeCount > 0 ? <span className={styles.navCount}>{recipeCount}</span> : null}
          </button>
        </nav>
      </div>
    </header>
  );
}
