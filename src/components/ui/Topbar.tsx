import { Link, useLocation } from "react-router-dom";
import styles from "./Topbar.module.css";

interface TopbarProps {
  recipeCount: number;
  stockCount: number;
  stockAlertCount: number;
  onOpenCatalogModal: () => void;
}

export function Topbar({
  recipeCount,
  stockCount,
  stockAlertCount,
  onOpenCatalogModal,
}: TopbarProps) {
  const { pathname } = useLocation();
  const isRecipesRoute = pathname === "/" || pathname.startsWith("/recettes/");
  const isStockRoute = pathname === "/stock";

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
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
            {stockAlertCount > 0 ? (
              <span className={styles.navCount} title="Alertes DLC">
                {stockAlertCount}
              </span>
            ) : stockCount > 0 ? (
              <span className={styles.navCount}>{stockCount}</span>
            ) : null}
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
