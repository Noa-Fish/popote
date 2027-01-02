import type { MouseEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import type { UserProfile } from "../../domain/models/household";
import { useOptionalRecipeFilters } from "../../features/recipes/context/RecipeFiltersContext";
import { PopoteLogoMark } from "./Icons";
import styles from "./Topbar.module.css";

interface TopbarProps {
  profile?: Pick<UserProfile, "firstName" | "avatarUrl"> | null;
  hasUnreadWhatsNew?: boolean;
}

export function Topbar({ hasUnreadWhatsNew = false }: TopbarProps) {
  const { pathname } = useLocation();
  const recipeFilters = useOptionalRecipeFilters();
  const isRecipesRoute =
    pathname === "/" ||
    pathname.startsWith("/recettes/") ||
    pathname.startsWith("/explorer/");
  const isHouseholdPage = pathname === "/foyer";
  const isHouseholdSection =
    isHouseholdPage || pathname === "/stock" || pathname.startsWith("/foyer/");
  const isProfileRoute = pathname.startsWith("/profil") || pathname === "/favoris";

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
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Link
          to="/"
          onClick={handleRecipesClick}
          className={styles.brand}
          aria-label="Accueil Popote"
        >
          <PopoteLogoMark className={styles.brandIcon} width={28} height={28} />
          <span className={styles.brandWordmark}>popote</span>
        </Link>

        <div className={styles.actions}>
          <nav className={styles.navTabs} aria-label="Navigation principale">
            <Link
              to="/"
              onClick={handleRecipesClick}
              aria-current={isRecipesRoute ? "page" : undefined}
              className={`${styles.navTab} ${isRecipesRoute ? styles.navTabActive : ""}`}
            >
              Recettes
            </Link>
            <Link
              to="/foyer"
              aria-current={isHouseholdPage ? "page" : undefined}
              className={`${styles.navTab} ${isHouseholdSection ? styles.navTabActive : ""}`}
            >
              Foyer
            </Link>
          </nav>

          <Link
            to="/profil"
            aria-label="Mon profil"
            aria-current={isProfileRoute ? "page" : undefined}
            className={`${styles.profileLink} ${isProfileRoute ? styles.profileLinkActive : ""}`}
          >
            <span className={styles.profileIconWrap}>
              <svg
                className={styles.profileIcon}
                viewBox="0 0 28 28"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <g className={styles.profileIconGroup}>
                  <circle className={styles.profileIconFill} cx="14" cy="10" r="4.5" />
                  <path className={styles.profileIconFill} d="M6.5 23a7.5 7.5 0 0 1 15 0" />
                  <path
                    className={styles.profileSmile}
                    d="M12.3 10.7c.45.55 1 .8 1.7.8s1.25-.25 1.7-.8"
                    strokeWidth={1.5}
                  />
                </g>
              </svg>
              {hasUnreadWhatsNew ? (
                <span className={styles.profileUnreadDot} aria-label="Nouveautés non lues" />
              ) : null}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
