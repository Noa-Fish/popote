import { Link, useLocation } from "react-router-dom";
import styles from "./Topbar.module.css";

interface TopbarProps {
  stockCount: number;
}

export function Topbar({ stockCount }: TopbarProps) {
  const { pathname } = useLocation();
  const isRecipesRoute = pathname === "/" || pathname.startsWith("/recettes/");
  const isStockRoute = pathname === "/stock";
  const isHouseholdRoute = pathname === "/foyer";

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
            aria-current={isRecipesRoute ? "page" : undefined}
            className={`${styles.navTab} ${isRecipesRoute ? styles.navTabActive : ""}`}
          >
            Recettes
          </Link>
          <Link
            to="/stock"
            aria-current={isStockRoute ? "page" : undefined}
            className={`${styles.navTab} ${isStockRoute ? styles.navTabActive : ""}`}
          >
            <span>Stock</span>
            {stockCount > 0 ? <span className={styles.navCount}>{stockCount}</span> : null}
          </Link>
          <Link
            to="/foyer"
            aria-current={isHouseholdRoute ? "page" : undefined}
            className={`${styles.navTab} ${isHouseholdRoute ? styles.navTabActive : ""}`}
          >
            Foyer
          </Link>
        </nav>
      </div>
    </header>
  );
}
