import type { MouseEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { useOptionalRecipeFilters } from "../../features/recipes/context/RecipeFiltersContext";
import styles from "./BottomNav.module.css";

export function BottomNav() {
  const { pathname } = useLocation();
  const recipeFilters = useOptionalRecipeFilters();
  const isRecipesRoute =
    pathname === "/" ||
    pathname.startsWith("/recettes/") ||
    pathname.startsWith("/explorer/");
  const isHouseholdPage = pathname === "/foyer";
  const isHouseholdSection = isHouseholdPage || pathname === "/stock";

  const handleRecipesClick = (e: MouseEvent<HTMLAnchorElement>) => {
    recipeFilters?.consumePendingScroll();
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  };

  return (
    <nav className={styles.bottomNav} aria-label="Navigation principale mobile">
      <Link
        to="/"
        onClick={handleRecipesClick}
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
        to="/foyer"
        aria-current={isHouseholdPage ? "page" : undefined}
        className={`${styles.tab} ${isHouseholdSection ? styles.tabActive : ""}`}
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
        </span>
        <span className={styles.label}>Foyer</span>
      </Link>
    </nav>
  );
}
