import { Link, useLocation } from "react-router-dom";
import { BookOpenIcon, BoxIcon, UsersIcon } from "./Icons";
import styles from "./BottomNav.module.css";

interface BottomNavProps {
  stockCount: number;
}

export function BottomNav({ stockCount }: BottomNavProps) {
  const { pathname } = useLocation();
  const isRecipesRoute = pathname === "/" || pathname.startsWith("/recettes/");
  const isStockRoute = pathname === "/stock";
  const isHouseholdRoute = pathname === "/foyer";

  return (
    <nav className={styles.bottomNav} aria-label="Navigation principale mobile">
      <Link
        to="/"
        aria-current={isRecipesRoute ? "page" : undefined}
        className={`${styles.tab} ${isRecipesRoute ? styles.tabActive : ""}`}
      >
        <span className={styles.iconWrap}>
          <BookOpenIcon className={styles.icon} />
        </span>
        <span className={styles.label}>Recettes</span>
      </Link>

      <Link
        to="/stock"
        aria-current={isStockRoute ? "page" : undefined}
        className={`${styles.tab} ${isStockRoute ? styles.tabActive : ""}`}
      >
        <span className={styles.iconWrap}>
          <BoxIcon className={styles.icon} />
          {stockCount > 0 ? <span className={styles.badge}>{stockCount}</span> : null}
        </span>
        <span className={styles.label}>Stock</span>
      </Link>

      <Link
        to="/foyer"
        aria-current={isHouseholdRoute ? "page" : undefined}
        className={`${styles.tab} ${isHouseholdRoute ? styles.tabActive : ""}`}
      >
        <span className={styles.iconWrap}>
          <UsersIcon className={styles.icon} />
        </span>
        <span className={styles.label}>Foyer</span>
      </Link>
    </nav>
  );
}
