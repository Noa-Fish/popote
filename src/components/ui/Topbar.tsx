import { Link, useLocation } from "react-router-dom";
import type { UserProfile } from "../../domain/models/household";
import { PopoteLogoMark } from "./Icons";
import { ProfileAvatar } from "./ProfileAvatar";
import styles from "./Topbar.module.css";

interface TopbarProps {
  profile?: Pick<UserProfile, "firstName" | "avatarUrl"> | null;
  hasUnreadWhatsNew?: boolean;
}

export function Topbar({ profile = null, hasUnreadWhatsNew = false }: TopbarProps) {
  const { pathname } = useLocation();
  const isRecipesRoute = pathname === "/" || pathname.startsWith("/recettes/");
  const isHouseholdPage = pathname === "/foyer";
  const isHouseholdSection = isHouseholdPage || pathname === "/stock";
  const isProfileRoute = pathname === "/profil";

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Link to="/" className={styles.brand} aria-label="Accueil Popote">
          <PopoteLogoMark className={styles.brandIcon} width={28} height={28} />
          <span className={styles.brandWordmark}>popote</span>
        </Link>

        <div className={styles.actions}>
          <nav className={styles.navTabs} aria-label="Navigation principale">
            <Link
              to="/"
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
            <ProfileAvatar
              avatarUrl={profile?.avatarUrl}
              firstName={profile?.firstName}
              size="md"
              hasUnreadDot={hasUnreadWhatsNew}
              className={styles.profileAvatar}
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
