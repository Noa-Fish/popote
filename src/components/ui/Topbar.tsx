import { Link, useLocation } from "react-router-dom";
import { PopoteLogoMark } from "./Icons";
import styles from "./Topbar.module.css";

interface TopbarProps {
  urgentStockCount: number;
  hasUnreadWhatsNew?: boolean;
}

export function Topbar({ urgentStockCount, hasUnreadWhatsNew = false }: TopbarProps) {
  const { pathname } = useLocation();
  const isRecipesRoute = pathname === "/" || pathname.startsWith("/recettes/");
  const isStockRoute = pathname === "/stock";
  const isHouseholdRoute = pathname === "/foyer";

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Link to="/" className={styles.brand} aria-label="Accueil Popote">
          <PopoteLogoMark className={styles.brandIcon} width={28} height={28} />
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
            {urgentStockCount > 0 ? (
              <span
                className={styles.navCount}
                aria-label={`${urgentStockCount} aliment${urgentStockCount > 1 ? "s" : ""} à DLC proche`}
              >
                {urgentStockCount > 9 ? "9+" : urgentStockCount}
              </span>
            ) : null}
          </Link>
          <Link
            to="/foyer"
            aria-current={isHouseholdRoute ? "page" : undefined}
            className={`${styles.navTab} ${isHouseholdRoute ? styles.navTabActive : ""}`}
          >
            <span>Foyer</span>
            {hasUnreadWhatsNew ? (
              <span className={styles.navDot} aria-label="Nouveautés non lues" />
            ) : null}
          </Link>
        </nav>
      </div>
    </header>
  );
}
