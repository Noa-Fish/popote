import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useOnlineStatus } from "../../../app/useOnlineStatus";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  ChevronRightIcon,
  HeartIcon,
  MonitorIcon,
  PencilIcon,
  SmartphoneIcon,
  SparklesIcon,
  TabletIcon,
  TrashIcon,
  UserPlusIcon,
} from "../../../components/ui/Icons";
import { ProfileAvatar } from "../../../components/ui/ProfileAvatar";
import { ProfilePageSkeleton } from "../../../components/ui/Skeleton";
import { useAuth } from "../../auth/AuthContext";
import { InviteUserSheet } from "../../household/components/InviteUserSheet";
import { useHousehold } from "../../household/HouseholdContext";
import { usePwa } from "../../pwa/PwaContext";
import { useProfile } from "../ProfileContext";
import styles from "./ProfilePage.module.css";

const MAX_FIRST_NAME_LENGTH = 60;

export function ProfilePage() {
  const { client, user, signOut } = useAuth();
  const {
    profile,
    isProfileLoading = false,
    updateFirstName,
    updateAvatar,
    removeAvatar,
  } = useProfile();
  const { activeHousehold, needsHousehold, favoriteIds = new Set<string>() } = useHousehold();
  const isOnline = useOnlineStatus();
  const { isStandalone, platform, deviceKind, hasUnreadWhatsNew, openInstallSheet, openWhatsNew } =
    usePwa();

  const [firstName, setFirstName] = useState(profile?.firstName ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [photoBusy, setPhotoBusy] = useState<"upload" | "remove" | null>(null);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const ownedActiveHousehold =
    !needsHousehold && activeHousehold.mode === "cloud" && activeHousehold.role === "owner"
      ? { id: activeHousehold.id, name: activeHousehold.name }
      : null;

  const firstNameInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savingNameRef = useRef(false);

  useEffect(() => {
    setFirstName(profile?.firstName ?? "");
  }, [profile?.firstName]);

  const DeviceIcon =
    deviceKind === "desktop"
      ? MonitorIcon
      : deviceKind === "tablet"
        ? TabletIcon
        : SmartphoneIcon;

  const installHint =
    platform === "ios"
      ? "Safari iPhone"
      : platform === "android"
        ? "Android"
        : "Chrome / PC";

  const savedFirstName = (profile?.firstName ?? "").trim();
  const hasAvatar = Boolean(profile?.avatarUrl?.trim());

  async function saveFirstName() {
    if (!client || !user || !isOnline || savingNameRef.current) return;
    const trimmed = firstName.trim();
    if (trimmed.length > MAX_FIRST_NAME_LENGTH) {
      setNameError(`Le prénom ne peut pas dépasser ${MAX_FIRST_NAME_LENGTH} caractères.`);
      return;
    }
    if (trimmed === savedFirstName) {
      if (firstName !== trimmed) setFirstName(trimmed);
      setNameError(null);
      return;
    }

    savingNameRef.current = true;
    setSavingName(true);
    setNameError(null);
    try {
      const saved = await updateFirstName(trimmed);
      setFirstName(saved.firstName);
    } catch (err) {
      setNameError(
        err instanceof Error ? err.message : "Impossible d'enregistrer le prénom."
      );
    } finally {
      savingNameRef.current = false;
      setSavingName(false);
    }
  }

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !isOnline || photoBusy) return;

    setPhotoBusy("upload");
    setPhotoError(null);
    try {
      await updateAvatar(file);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Impossible de mettre à jour la photo."
      );
    } finally {
      setPhotoBusy(null);
    }
  }

  async function handleRemovePhoto() {
    if (!isOnline || photoBusy || !hasAvatar) return;
    setConfirmRemovePhoto(false);
    setPhotoBusy("remove");
    setPhotoError(null);
    try {
      await removeAvatar();
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Impossible de retirer la photo."
      );
    } finally {
      setPhotoBusy(null);
    }
  }

  function handleNameSubmit(e: FormEvent) {
    e.preventDefault();
    firstNameInputRef.current?.blur();
    void saveFirstName();
  }

  return (
    <main id="main-content" className={`container ${styles.page}`}>
      <h1 className={styles.title}>Profil</h1>

      {client && user && isProfileLoading && !profile ? (
        <ProfilePageSkeleton />
      ) : client && user ? (
        <>
          <section className={styles.card} aria-labelledby="profile-identity-heading">
            <h2 id="profile-identity-heading" className="sr-only">
              Identité
            </h2>

            <div className={styles.identityHead}>
              <div className={styles.avatarWrap}>
                <ProfileAvatar
                  avatarUrl={profile?.avatarUrl}
                  firstName={firstName || profile?.firstName}
                  size="lg"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/webp,image/jpeg,image/png"
                  className="sr-only"
                  aria-label="Choisir une photo de profil"
                  disabled={photoBusy !== null || !isOnline}
                  onChange={(e) => void handlePhotoChange(e)}
                />
                <button
                  type="button"
                  className={styles.avatarEditBtn}
                  aria-label="Changer la photo"
                  disabled={photoBusy !== null || !isOnline}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PencilIcon className={styles.avatarActionIcon} />
                </button>
                {hasAvatar ? (
                  <button
                    type="button"
                    className={styles.avatarDeleteBtn}
                    aria-label="Retirer la photo"
                    disabled={photoBusy !== null || !isOnline}
                    onClick={() => setConfirmRemovePhoto(true)}
                  >
                    <TrashIcon className={styles.avatarActionIcon} />
                  </button>
                ) : null}
              </div>

              <form onSubmit={handleNameSubmit} className={styles.identityMeta} noValidate>
                <label htmlFor="profile-first-name" className="sr-only">
                  Prénom
                </label>
                <input
                  ref={firstNameInputRef}
                  id="profile-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  enterKeyHint="done"
                  placeholder="Votre prénom…"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  onBlur={() => void saveFirstName()}
                  className={styles.identityNameInput}
                  disabled={savingName || !isOnline}
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? "profile-first-name-error" : undefined}
                />
                {user.email ? <p className={styles.meta}>{user.email}</p> : null}
              </form>
            </div>

            {nameError ? (
              <p id="profile-first-name-error" className={styles.error} role="alert">
                {nameError}
              </p>
            ) : null}

            {photoError ? (
              <p className={styles.error} role="alert">
                {photoError}
              </p>
            ) : null}
          </section>

          <BottomSheet
            open={confirmRemovePhoto}
            onClose={() => setConfirmRemovePhoto(false)}
            title="Retirer la photo de profil ?"
            footer={
              <>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => setConfirmRemovePhoto(false)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{
                    background: "var(--coral)",
                    borderColor: "var(--coral)",
                    color: "#ffffff",
                  }}
                  onClick={() => void handleRemovePhoto()}
                >
                  Supprimer
                </button>
              </>
            }
          >
            <p className={styles.meta}>
              Votre photo actuelle sera remplacée par vos initiales.
            </p>
          </BottomSheet>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Mes goûts &amp; allergies</h2>
            <Link to="/profil/regimes" className={styles.shortcutRow}>
              <span className={styles.shortcutLead}>
                <span className={styles.shortcutIconWrap}>
                  <span className={styles.shortcutIcon}>
                    <HeartIcon />
                  </span>
                </span>
                <span className={styles.shortcutText}>
                  <span className={styles.shortcutTitle}>Préférences alimentaires</span>
                  <span className={styles.shortcutMeta}>
                    {(() => {
                      const dCount = profile?.dietHabits?.length ?? 0;
                      const eCount = profile?.excludedIngredients?.length ?? 0;
                      if (dCount === 0 && eCount === 0) return "Aucun goût configuré";
                      const parts: string[] = [];
                      if (dCount > 0) parts.push(`${dCount} régime${dCount > 1 ? "s" : ""}`);
                      if (eCount > 0) parts.push(`${eCount} exclu${eCount > 1 ? "s" : ""}`);
                      return parts.join(" · ");
                    })()}
                  </span>
                </span>
              </span>
              <ChevronRightIcon className={styles.shortcutChevron} />
            </Link>
          </section>
        </>
      ) : (
        <section className={styles.card}>
          <p className={styles.meta}>
            Mode local actif (Supabase non configuré). La gestion du compte nécessite une
            connexion cloud.
          </p>
        </section>
      )}

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Mes recettes</h2>
        <Link to="/favoris" className={styles.shortcutRow}>
          <span className={styles.shortcutLead}>
            <span className={`${styles.shortcutIconWrap} ${styles.shortcutIconWrapFav}`}>
              <span className={`${styles.shortcutIcon} ${styles.shortcutIconFav}`}>
                <HeartIcon filled />
              </span>
            </span>
            <span className={styles.shortcutText}>
              <span className={styles.shortcutTitle}>Mes favoris</span>
              <span className={styles.shortcutMeta}>
                {favoriteIds.size === 0
                  ? "Aucune recette enregistrée"
                  : `${favoriteIds.size} recette${favoriteIds.size > 1 ? "s" : ""} enregistrée${favoriteIds.size > 1 ? "s" : ""}`}
              </span>
            </span>
          </span>
          <ChevronRightIcon className={styles.shortcutChevron} />
        </Link>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Application</h2>
        <div className={styles.settingsList}>
          {client && user && isProfileLoading && !profile ? (
        <ProfilePageSkeleton />
      ) : client && user ? (
            <button
              type="button"
              className={styles.settingRow}
              disabled={!isOnline}
              onClick={() => setInviteOpen(true)}
            >
              <span className={styles.settingLabel}>
                <UserPlusIcon className={styles.settingIcon} />
                <span>Inviter un proche</span>
              </span>
              <span className={styles.settingHint}>
                {isOnline ? "Lien / message" : "Hors ligne"}
              </span>
            </button>
          ) : null}

          {!isStandalone ? (
            <button type="button" className={styles.settingRow} onClick={openInstallSheet}>
              <span className={styles.settingLabel}>
                <DeviceIcon className={styles.settingIcon} />
                <span>Installer l&apos;application</span>
              </span>
              <span className={styles.settingHint}>{installHint}</span>
            </button>
          ) : null}

          <button type="button" className={styles.settingRow} onClick={openWhatsNew}>
            <span className={styles.settingLabel}>
              <SparklesIcon className={styles.settingIcon} />
              <span>Nouveautés &amp; À venir</span>
              {hasUnreadWhatsNew ? (
                <span className={styles.unreadDot} aria-label="Nouveautés non lues" />
              ) : null}
            </span>
            <span className={hasUnreadWhatsNew ? styles.unreadBadge : styles.settingHint}>
              {hasUnreadWhatsNew ? "Nouveau" : "Voir"}
            </span>
          </button>
        </div>
      </section>

      {client && user && isProfileLoading && !profile ? (
        <ProfilePageSkeleton />
      ) : client && user ? (
        <>
          <InviteUserSheet
            open={inviteOpen}
            onClose={() => setInviteOpen(false)}
            mode="app"
            household={ownedActiveHousehold}
          />

          <button
            type="button"
            className={styles.signOutBtn}
            onClick={() => void signOut()}
          >
            Se déconnecter
          </button>
        </>
      ) : null}
    </main>
  );
}
