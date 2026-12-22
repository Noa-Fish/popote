import { Link, useLocation } from "react-router-dom";
import styles from "./BottomNav.module.css";

interface BottomNavProps {
  urgentStockCount: number;
  hasUnreadWhatsNew?: boolean;
}

export function BottomNav({ urgentStockCount, hasUnreadWhatsNew = false }: BottomNavProps) {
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
          <svg
            className={styles.icon}
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <g className={styles.toqueGroup}>
              <path
                className={styles.toqueFill}
                d="M8 16.5V15.2C6.1 14.7 4.8 13.1 4.8 11.1C4.8 8.9 6.6 7.1 8.8 7.1C9.5 7.1 10.2 7.3 10.8 7.6C11.5 6.1 12.7 5.2 14 5.2C15.3 5.2 16.5 6.1 17.2 7.6C17.8 7.3 18.5 7.1 19.2 7.1C21.4 7.1 23.2 8.9 23.2 11.1C23.2 13.1 21.9 14.7 20 15.2V16.5H8Z"
              />
              <path
                className={styles.toqueFill}
                d="M8 16.5H20V21.5C20 22.3 19.3 23 18.5 23H9.5C8.7 23 8 22.3 8 21.5V16.5Z"
              />
              <line x1="8" y1="19.8" x2="20" y2="19.8" />
            </g>
          </svg>
        </span>
        <span className={styles.label}>Recettes</span>
      </Link>

      <Link
        to="/stock"
        aria-current={isStockRoute ? "page" : undefined}
        className={`${styles.tab} ${isStockRoute ? styles.tabActive : ""}`}
      >
        <span className={styles.iconWrap}>
          <svg
            className={styles.icon}
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <g className={styles.fridgeInterior}>
              <rect x="7.8" y="12.2" width="11.4" height="11" rx="1.5" fill="#FDE8D0" stroke="none" />
              <line x1="8.8" y1="16.5" x2="18.2" y2="16.5" stroke="var(--coral)" strokeWidth={1.4} />
              <line x1="8.8" y1="20.4" x2="18.2" y2="20.4" stroke="var(--coral)" strokeWidth={1.4} />
              <path
                d="M10.4 16.5V14.3C10.4 13.9 10.6 13.6 10.9 13.5V12.8H11.9V13.5C12.2 13.6 12.4 13.9 12.4 14.3V16.5Z"
                fill="var(--coral)"
                stroke="none"
              />
              <rect x="14.2" y="13.8" width="2.8" height="2.7" rx="0.6" fill="#E48469" stroke="none" />
              <rect x="10.4" y="18.2" width="5.6" height="2.2" rx="0.6" fill="#E48469" stroke="none" />
            </g>
            <rect x="7" y="4" width="13" height="20" rx="2.5" />
            <line x1="7" y1="11.5" x2="20" y2="11.5" />
            <line x1="10" y1="7" x2="10" y2="8.8" />
            <line className={styles.fridgeClosedHandle} x1="10" y1="14.5" x2="10" y2="18" />
            <g className={styles.fridgeOpenDoor}>
              <path
                d="M20 11.8L24.8 13.5V22.5L20 23.8V11.8Z"
                fill="var(--surface)"
                stroke="var(--coral)"
                strokeWidth={1.8}
              />
            </g>
          </svg>
          {urgentStockCount > 0 ? (
            <span
              className={styles.badge}
              aria-label={`${urgentStockCount} aliment${urgentStockCount > 1 ? "s" : ""} à DLC proche`}
            >
              {urgentStockCount > 9 ? "9+" : urgentStockCount}
            </span>
          ) : null}
        </span>
        <span className={styles.label}>Stock</span>
      </Link>

      <Link
        to="/foyer"
        aria-current={isHouseholdRoute ? "page" : undefined}
        className={`${styles.tab} ${isHouseholdRoute ? styles.tabActive : ""}`}
      >
        <span className={styles.iconWrap}>
          <svg
            className={styles.icon}
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <g className={styles.houseSmoke}>
              <circle cx="19.8" cy="4.9" r="1.15" fill="#FDE8D0" stroke="var(--coral)" strokeWidth={1.4} />
              <circle cx="22.1" cy="3.1" r="1.45" fill="#FDE8D0" stroke="var(--coral)" strokeWidth={1.4} />
              <path d="M18.9 7.1C18.9 6.6 19.3 6.3 19.7 6.1" stroke="var(--coral)" strokeWidth={1.4} />
            </g>
            <path d="M18.2 10.1V7.6H21.2V12.5" />
            <path d="M5.5 14L14 7L22.5 14V22.5C22.5 23.3 21.8 24 21 24H7C6.2 24 5.5 23.3 5.5 22.5V14Z" />
            <path
              className={styles.houseDoor}
              d="M11.2 24V18.5C11.2 17 12.4 15.8 14 15.8C15.6 15.8 16.8 17 16.8 18.5V24"
            />
          </svg>
          {hasUnreadWhatsNew ? (
            <span className={styles.unreadDot} aria-label="Nouveautés non lues" />
          ) : null}
        </span>
        <span className={styles.label}>Foyer</span>
      </Link>
    </nav>
  );
}
