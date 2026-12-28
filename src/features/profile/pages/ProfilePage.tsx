import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useOnlineStatus } from "../../../app/useOnlineStatus";
import {
  CameraIcon,
  MonitorIcon,
  SmartphoneIcon,
  SparklesIcon,
  TabletIcon,
} from "../../../components/ui/Icons";
import { ProfileAvatar } from "../../../components/ui/ProfileAvatar";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../../household/HouseholdContext";
import { usePwa } from "../../pwa/PwaContext";
import { ProfileTastesCard } from "../components/ProfileTastesCard";
import { useProfile } from "../ProfileContext";
import styles from "./ProfilePage.module.css";

const MAX_FIRST_NAME_LENGTH = 60;

export function ProfilePage() {
  const { client, user, signOut } = useAuth();
  const { profile, updateFirstName, updateAvatar, removeAvatar, updateTastes } = useProfile();
  const { ingredientCatalog } = useHousehold();
  const isOnline = useOnlineStatus();
  const { isStandalone, platform, deviceKind, hasUnreadWhatsNew, openInstallSheet, openWhatsNew } =
    usePwa();

  const [firstName, setFirstName] = useState(profile?.firstName ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [photoBusy, setPhotoBusy] = useState<"upload" | "remove" | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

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
  const displayName = firstName.trim() || savedFirstName || "Votre profil";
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

      {client && user ? (
        <>
          <section className={styles.card} aria-labelledby="profile-identity-heading">
            <h2 id="profile-identity-heading" className="sr-only">
              Identité
            </h2>

            <div className={styles.identityHead}>
              <ProfileAvatar
                avatarUrl={profile?.avatarUrl}
                firstName={firstName || profile?.firstName}
                size="lg"
              />
              <div className={styles.identityMeta}>
                <p className={styles.identityName}>{displayName}</p>
                {user.email ? <p className={styles.meta}>{user.email}</p> : null}
              </div>
            </div>

            <div className={styles.photoActions}>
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
                className={`${styles.secondaryBtn} ${styles.photoBtn}`}
                disabled={photoBusy !== null || !isOnline}
                onClick={() => fileInputRef.current?.click()}
              >
                <CameraIcon className={styles.btnIcon} />
                <span>{photoBusy === "upload" ? "Envoi…" : "Changer la photo"}</span>
              </button>

              {hasAvatar ? (
                <button
                  type="button"
                  className={`${styles.ghostBtn} ${styles.ghostDanger}`}
                  disabled={photoBusy !== null || !isOnline}
                  onClick={() => void handleRemovePhoto()}
                >
                  {photoBusy === "remove" ? "Suppression…" : "Retirer"}
                </button>
              ) : null}
            </div>

            {photoError ? (
              <p className={styles.error} role="alert">
                {photoError}
              </p>
            ) : null}

            <form onSubmit={handleNameSubmit} className={styles.formStack} noValidate>
              <div className={styles.field}>
                <label htmlFor="profile-first-name" className={styles.label}>
                  Prénom
                </label>
                <input
                  ref={firstNameInputRef}
                  id="profile-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  enterKeyHint="done"
                  placeholder="Ex. Camille…"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  onBlur={() => void saveFirstName()}
                  className={styles.input}
                  disabled={savingName || !isOnline}
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? "profile-first-name-error" : undefined}
                />
              </div>

              {nameError ? (
                <p id="profile-first-name-error" className={styles.error} role="alert">
                  {nameError}
                </p>
              ) : null}
            </form>
          </section>

          <ProfileTastesCard
            dietHabits={profile?.dietHabits ?? []}
            excludedIngredients={profile?.excludedIngredients ?? []}
            ingredientCatalog={ingredientCatalog}
            disabled={!isOnline || !user}
            onSave={async (next) => {
              await updateTastes(next);
            }}
          />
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
        <h2 className={styles.cardTitle}>Application</h2>
        <div className={styles.settingsList}>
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

      {client && user ? (
        <button
          type="button"
          className={styles.signOutBtn}
          onClick={() => void signOut()}
        >
          Se déconnecter
        </button>
      ) : null}
    </main>
  );
}
