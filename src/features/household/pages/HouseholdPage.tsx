import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  CheckIcon,
  ChevronDownIcon,
  PencilIcon,
  RefreshCwIcon,
  ShareIcon,
  SmartphoneIcon,
  SparklesIcon,
} from "../../../components/ui/Icons";
import { checkForAppUpdate, type PwaUpdateCheckResult } from "../../../app/pwaUpdate";
import { usePwa } from "../../pwa/PwaContext";
import {
  formatMemberDisplayName,
  isValidInviteCode,
  SHARED_CATALOG_HOUSEHOLD_ID,
  type HouseholdInvite,
  type HouseholdMember,
  type UserProfile,
} from "../../../domain/models/household";
import {
  createHouseholdInvite,
  getUserProfile,
  listHouseholdInvites,
  listHouseholdMembers,
  upsertUserProfile,
} from "../../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../HouseholdContext";
import styles from "./HouseholdPage.module.css";

type BusyAction = "create" | "rename" | "join" | "invite" | "danger" | "profile" | null;
type SwitcherView = "list" | "create" | "join";

function profileCacheKey(userId: string): string {
  return `popote_user_profile_${userId}`;
}

function readCachedProfile(userId: string): UserProfile | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(profileCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      userId,
      firstName: typeof parsed.firstName === "string" ? parsed.firstName : "",
    };
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: UserProfile): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(profileCacheKey(profile.userId), JSON.stringify(profile));
    }
  } catch {
    // ignore storage errors
  }
}

function formatUsesCount(count: number): string {
  if (count <= 0) return "0 utilisation";
  return `Utilisé ${count} fois`;
}

export function HouseholdPage() {
  const { client, user, signOut } = useAuth();
  const { isStandalone, platform, hasUnreadWhatsNew, openInstallSheet, openWhatsNew } = usePwa();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckResult, setUpdateCheckResult] = useState<PwaUpdateCheckResult | null>(null);
  const {
    activeHousehold,
    households,
    needsHousehold,
    isOnline,
    switchHousehold,
    createHousehold,
    renameHousehold,
    deleteHousehold,
    leaveHousehold,
    joinHouseholdByCode,
  } = useHousehold();

  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);
  const [firstName, setFirstName] = useState("");
  const [savedFirstName, setSavedFirstName] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherView, setSwitcherView] = useState<SwitcherView>("list");
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [copiedState, setCopiedState] = useState<"code" | "share" | null>(null);
  const [confirmDanger, setConfirmDanger] = useState<"delete" | "leave" | null>(null);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinInfo, setJoinInfo] = useState<string | null>(null);

  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const createInputRef = useRef<HTMLInputElement | null>(null);
  const joinInputRef = useRef<HTMLInputElement | null>(null);
  const firstNameInputRef = useRef<HTMLInputElement | null>(null);
  const savingProfileRef = useRef(false);
  const activeHouseholdIdRef = useRef(activeHousehold.id);
  activeHouseholdIdRef.current = activeHousehold.id;

  const busy = busyAction !== null;
  const mutationsDisabled = busy || !isOnline;
  const isOwner = activeHousehold.role === "owner";
  const canDelete = isOwner && activeHousehold.id !== SHARED_CATALOG_HOUSEHOLD_ID;
  const activeInvite = invites[0] ?? null;

  const handleCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateCheckResult(null);
    try {
      const result = await checkForAppUpdate();
      setUpdateCheckResult(result);
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const updateHint = !isOnline
    ? "Hors ligne"
    : checkingUpdate
      ? "Vérification…"
      : updateCheckResult === "updating"
        ? "Mise à jour en cours…"
        : updateCheckResult === "up-to-date" || updateCheckResult === "unsupported"
          ? "Aucune mise à jour"
          : "Vérifier";

  const installHint =
    platform === "ios"
      ? "Safari iPhone"
      : platform === "android"
        ? "Android"
        : "Chrome / PC";

  const loadDetails = useCallback(async () => {
    const targetHouseholdId = activeHousehold.id;
    if (!client || !user || needsHousehold || activeHousehold.mode !== "cloud") {
      setMembers([]);
      setInvites([]);
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    try {
      const m = await listHouseholdMembers(client, targetHouseholdId);
      if (activeHouseholdIdRef.current === targetHouseholdId) {
        setMembers(m);
      }
      if (isOwner) {
        const inv = await listHouseholdInvites(client, targetHouseholdId);
        if (activeHouseholdIdRef.current === targetHouseholdId) {
          setInvites(inv);
        }
      } else {
        setInvites([]);
      }
    } catch {
      // Offline: keep last known state without blocking the page
    } finally {
      if (activeHouseholdIdRef.current === targetHouseholdId) {
        setMembersLoading(false);
      }
    }
  }, [client, user, needsHousehold, activeHousehold.id, activeHousehold.mode, isOwner]);

  useEffect(() => {
    if (!user) return;
    const cached = readCachedProfile(user.id);
    if (cached) {
      setFirstName(cached.firstName);
      setSavedFirstName(cached.firstName.trim());
    }
    if (!client) return;
    let cancelled = false;
    void getUserProfile(client, user.id)
      .then((profile) => {
        if (cancelled) return;
        setFirstName(profile.firstName);
        setSavedFirstName(profile.firstName.trim());
        writeCachedProfile(profile);
      })
      .catch(() => {
        // Offline: keep cached profile
      });
    return () => {
      cancelled = true;
    };
  }, [client, user]);

  useEffect(() => {
    setEditingName(false);
    setConfirmDanger(null);
    setInviteSheetOpen(false);
    setCopiedState(null);
    setActionError(null);
    setRenameError(null);
    setInviteError(null);
    void loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    if (
      editingName &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: fine)").matches
    ) {
      renameInputRef.current?.focus();
    }
  }, [editingName]);

  function openSwitcher(initialView: SwitcherView = "list") {
    setSwitcherView(initialView);
    setCreateError(null);
    setJoinError(null);
    setJoinInfo(null);
    setSwitcherOpen(true);
  }

  function closeSwitcher() {
    setSwitcherOpen(false);
    setSwitcherView("list");
    setCreateError(null);
    setJoinError(null);
    setJoinInfo(null);
  }

  async function handleOpenInviteSheet() {
    setInviteError(null);
    setCopiedState(null);
    setInviteSheetOpen(true);

    if (!client || !user || !isOwner || invites.length > 0) return;

    const targetHouseholdId = activeHousehold.id;
    setBusyAction("invite");
    try {
      const inv = await createHouseholdInvite(client, targetHouseholdId, user.id);
      if (activeHouseholdIdRef.current === targetHouseholdId) {
        setInvites([inv]);
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Impossible de générer un code.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateHousehold(e: FormEvent) {
    e.preventDefault();
    if (newName.trim().length < 2) {
      setCreateError("Le nom du foyer doit contenir au moins 2 caractères.");
      createInputRef.current?.focus();
      return;
    }
    setBusyAction("create");
    setCreateError(null);
    try {
      await createHousehold(newName.trim());
      setNewName("");
      closeSwitcher();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Impossible de créer le foyer.");
      createInputRef.current?.focus();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRenameSubmit(e: FormEvent) {
    e.preventDefault();
    if (renameValue.trim().length < 2) {
      setRenameError("Le nom du foyer doit contenir au moins 2 caractères.");
      renameInputRef.current?.focus();
      return;
    }
    const targetHouseholdId = activeHousehold.id;
    setBusyAction("rename");
    setRenameError(null);
    try {
      await renameHousehold(targetHouseholdId, renameValue.trim());
      setEditingName(false);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : "Impossible de renommer le foyer.");
      renameInputRef.current?.focus();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmDanger() {
    const targetHouseholdId = activeHousehold.id;
    setBusyAction("danger");
    setActionError(null);
    try {
      if (confirmDanger === "delete") {
        await deleteHousehold(targetHouseholdId);
      } else if (confirmDanger === "leave") {
        await leaveHousehold(targetHouseholdId);
      }
      setConfirmDanger(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action impossible pour ce foyer.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    setJoinInfo(null);
    if (!isValidInviteCode(inviteCode)) {
      setJoinError("Format attendu : POP-XXXX (ex. POP-7K2M).");
      joinInputRef.current?.focus();
      return;
    }
    const existingIds = new Set(households.map((h) => h.id));
    setBusyAction("join");
    setJoinError(null);
    try {
      const target = await joinHouseholdByCode(inviteCode);
      setInviteCode("");
      if (target && existingIds.has(target.id)) {
        setJoinInfo(`Vous faites déjà partie de « ${target.name} ».`);
      } else {
        closeSwitcher();
      }
    } catch (err) {
      setJoinError(
        err instanceof Error ? err.message : "Ce code d'invitation est invalide ou a été révoqué."
      );
      joinInputRef.current?.focus();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateInvite() {
    if (!client || !user) return;
    const targetHouseholdId = activeHousehold.id;
    setBusyAction("invite");
    setInviteError(null);
    try {
      const inv = await createHouseholdInvite(client, targetHouseholdId, user.id);
      if (activeHouseholdIdRef.current === targetHouseholdId) {
        setInvites([inv]);
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Impossible de générer un code.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedState("code");
      setInviteError(null);
      window.setTimeout(() => setCopiedState((c) => (c === "code" ? null : c)), 2000);
    } catch {
      setInviteError(`Copie manuelle du code : ${code}`);
    }
  }

  async function handleShareInvite(code: string) {
    const shareText = `Rejoins le foyer « ${activeHousehold.name} » sur Popote avec le code : ${code}`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Invitation Popote — ${activeHousehold.name}`,
          text: shareText,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedState("share");
      setInviteError(null);
      window.setTimeout(() => setCopiedState((c) => (c === "share" ? null : c)), 2000);
    } catch {
      setInviteError(`Code à partager : ${code}`);
    }
  }

  async function saveFirstName() {
    if (!client || !user || !isOnline || savingProfileRef.current) return;
    const trimmed = firstName.trim();
    if (trimmed === savedFirstName) {
      if (firstName !== trimmed) setFirstName(trimmed);
      return;
    }
    savingProfileRef.current = true;
    setBusyAction("profile");
    setProfileError(null);
    try {
      const saved = await upsertUserProfile(client, {
        userId: user.id,
        firstName: trimmed,
      });
      setFirstName(saved.firstName);
      setSavedFirstName(saved.firstName.trim());
      writeCachedProfile(saved);
      await loadDetails();
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Impossible d'enregistrer le prénom."
      );
    } finally {
      savingProfileRef.current = false;
      setBusyAction(null);
    }
  }

  const switcherTitle =
    switcherView === "create"
      ? "Créer un foyer"
      : switcherView === "join"
        ? "Rejoindre un foyer"
        : "Changer de foyer";

  return (
    <main id="main-content" className={`container ${styles.page}`}>
      <h1 className={styles.title}>Foyer</h1>

      {needsHousehold ? (
        <>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Bienvenue sur Popote</h2>
            <p className={styles.meta}>
              Vous n&apos;appartenez encore à aucun foyer. Rejoignez un proche avec son code{" "}
              <strong>POP-XXXX</strong> ou créez votre propre foyer.
            </p>
            <div className={styles.actionsRow}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={mutationsDisabled}
                onClick={() => openSwitcher("create")}
              >
                + Créer un foyer
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={mutationsDisabled}
                onClick={() => openSwitcher("join")}
              >
                Rejoindre un foyer
              </button>
            </div>
          </section>
        </>
      ) : (
        <>
          {/* 1. Sélecteur de foyer actif */}
          <button
            type="button"
            className={styles.switcherCard}
            aria-haspopup="dialog"
            aria-expanded={switcherOpen}
            onClick={() => openSwitcher("list")}
          >
            <div className={styles.switcherText}>
              <span className={styles.switcherEyebrow}>Foyer actif</span>
              <h2 className={styles.switcherName}>{activeHousehold.name}</h2>
              <span className={styles.meta}>
                {isOwner ? "Propriétaire" : "Membre"}
                {members.length > 0
                  ? ` · ${members.length} membre${members.length > 1 ? "s" : ""}`
                  : ""}
              </span>
            </div>
            <ChevronDownIcon className={styles.switcherChevron} />
          </button>

          {client && user ? (
            <>
              {/* 2. Carte Membres & Invitation */}
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <h2 className={styles.cardTitle}>Membres &amp; invitation</h2>
                  {members.length > 0 ? (
                    <span className={styles.countPill}>{members.length}</span>
                  ) : null}
                </div>

                {members.length > 0 ? (
                  <ul className={styles.memberList}>
                    {members.map((member) => {
                      const displayName = formatMemberDisplayName(member);
                      const isSelf = member.userId === user.id;
                      const showEmailSub =
                        Boolean(member.email) &&
                        displayName.toLowerCase() !== member.email?.toLowerCase();
                      return (
                        <li key={member.userId} className={styles.memberRow}>
                          <div className={styles.memberIdentity}>
                            <div className={styles.memberNameRow}>
                              <span className={styles.memberName}>{displayName}</span>
                              {isSelf ? <span className={styles.selfTag}>Vous</span> : null}
                            </div>
                            {showEmailSub ? (
                              <span className={styles.memberEmail}>{member.email}</span>
                            ) : null}
                          </div>
                          <span className={styles.roleBadge}>
                            {member.role === "owner" ? "Propriétaire" : "Membre"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={styles.meta}>
                    {membersLoading && isOnline
                      ? "Chargement des membres…"
                      : !isOnline
                        ? "Membres indisponibles hors ligne."
                        : "Aucun membre à afficher."}
                  </p>
                )}

                {isOwner ? (
                  <button
                    type="button"
                    className={`${styles.primaryBtn} ${styles.fullWidthBtn}`}
                    disabled={mutationsDisabled}
                    onClick={() => void handleOpenInviteSheet()}
                  >
                    Inviter dans ce foyer
                  </button>
                ) : null}
              </section>

              {/* 3. Carte Paramètres du foyer */}
              <section className={styles.card}>
                <h2 className={styles.cardTitle}>Paramètres du foyer</h2>

                {editingName ? (
                  <form onSubmit={handleRenameSubmit} className={styles.formStack} noValidate>
                    <label htmlFor="rename-household-input" className={styles.label}>
                      Nouveau nom du foyer
                    </label>
                    <div className={styles.formRow}>
                      <input
                        ref={renameInputRef}
                        id="rename-household-input"
                        name="renameHousehold"
                        type="text"
                        autoComplete="off"
                        aria-invalid={Boolean(renameError)}
                        aria-describedby={renameError ? "rename-error" : undefined}
                        value={renameValue}
                        onChange={(e) => {
                          setRenameValue(e.target.value);
                          if (renameError) setRenameError(null);
                        }}
                        placeholder="Ex. Maison…"
                        className={styles.input}
                        disabled={busy}
                      />
                      <button type="submit" className={styles.secondaryBtn} disabled={busy}>
                        {busyAction === "rename" ? "Enregistrement…" : "Enregistrer"}
                      </button>
                      <button
                        type="button"
                        className={styles.ghostBtn}
                        disabled={busy}
                        onClick={() => {
                          setEditingName(false);
                          setRenameError(null);
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                    {renameError ? (
                      <p id="rename-error" className={styles.error} role="alert">
                        {renameError}
                      </p>
                    ) : null}
                  </form>
                ) : confirmDanger ? (
                  <div className={styles.confirmBox}>
                    <p className={styles.meta}>
                      {confirmDanger === "delete"
                        ? `Supprimer définitivement « ${activeHousehold.name} » et ses favoris/stock ?`
                        : `Quitter « ${activeHousehold.name} » ? Vous pourrez revenir avec son code.`}
                    </p>
                    <div className={styles.actionsRow}>
                      <button
                        type="button"
                        className={styles.dangerBtn}
                        disabled={busy}
                        onClick={() => void handleConfirmDanger()}
                      >
                        {busyAction === "danger"
                          ? confirmDanger === "delete"
                            ? "Suppression…"
                            : "En cours…"
                          : confirmDanger === "delete"
                            ? "Confirmer la suppression"
                            : "Confirmer"}
                      </button>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        disabled={busy}
                        onClick={() => setConfirmDanger(null)}
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.settingsList}>
                    {isOwner ? (
                      <button
                        type="button"
                        className={styles.settingRow}
                        disabled={mutationsDisabled}
                        onClick={() => {
                          setRenameValue(activeHousehold.name);
                          setRenameError(null);
                          setEditingName(true);
                        }}
                      >
                        <span className={styles.settingLabel}>
                          <PencilIcon className={styles.settingIcon} />
                          <span>Renommer le foyer</span>
                        </span>
                        <span className={styles.settingHint}>{activeHousehold.name}</span>
                      </button>
                    ) : null}

                    {canDelete ? (
                      <button
                        type="button"
                        className={`${styles.settingRow} ${styles.settingDanger}`}
                        disabled={mutationsDisabled}
                        onClick={() => setConfirmDanger("delete")}
                      >
                        <span>Supprimer « {activeHousehold.name} »</span>
                      </button>
                    ) : !isOwner ? (
                      <button
                        type="button"
                        className={`${styles.settingRow} ${styles.settingDanger}`}
                        disabled={mutationsDisabled}
                        onClick={() => setConfirmDanger("leave")}
                      >
                        <span>Quitter « {activeHousehold.name} »</span>
                      </button>
                    ) : null}
                  </div>
                )}

                {actionError ? (
                  <p className={styles.error} role="alert">
                    {actionError}
                  </p>
                ) : null}
              </section>
            </>
          ) : (
            <section className={styles.card}>
              <p className={styles.meta}>
                Mode local actif (Supabase non configuré). Les fonctionnalités multi-foyers
                nécessitent une connexion cloud.
              </p>
            </section>
          )}
        </>
      )}

      {/* 4. Carte Compte & Profil */}
      {client && user ? (
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <h2 className={styles.cardTitle}>Compte &amp; profil</h2>
              <p className={styles.meta}>{user.email}</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              firstNameInputRef.current?.blur();
              void saveFirstName();
            }}
            className={styles.formStack}
            noValidate
          >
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
                  if (profileError) setProfileError(null);
                }}
                onBlur={() => void saveFirstName()}
                className={styles.input}
                disabled={mutationsDisabled}
                aria-invalid={Boolean(profileError)}
                aria-describedby={profileError ? "profile-error" : undefined}
              />
            </div>

            {profileError ? (
              <p id="profile-error" className={styles.error} role="alert">
                {profileError}
              </p>
            ) : null}
          </form>

          <div className={styles.accountFooter}>
            <button
              type="button"
              className={`${styles.ghostBtn} ${styles.ghostDanger}`}
              onClick={() => void signOut()}
            >
              Se déconnecter
            </button>
          </div>
        </section>
      ) : null}

      {/* 5. Carte Application (PWA, Nouveautés & Mises à jour) */}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Application</h2>
        <div className={styles.settingsList}>
          {!isStandalone ? (
            <button type="button" className={styles.settingRow} onClick={openInstallSheet}>
              <span className={styles.settingLabel}>
                <SmartphoneIcon className={styles.settingIcon} />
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

          <button
            type="button"
            className={styles.settingRow}
            disabled={!isOnline || checkingUpdate}
            onClick={() => void handleCheckUpdate()}
          >
            <span className={styles.settingLabel}>
              <RefreshCwIcon className={styles.settingIcon} />
              <span>Vérifier les mises à jour</span>
            </span>
            <span className={styles.settingHint}>{updateHint}</span>
          </button>
        </div>
      </section>

      {/* BottomSheet : Switcher de foyers / Créer / Rejoindre */}
      <BottomSheet
        open={switcherOpen}
        onClose={closeSwitcher}
        title={switcherTitle}
        footer={
          switcherView === "list" ? (
            <div className={styles.sheetFooterSplit}>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={mutationsDisabled}
                onClick={() => {
                  setCreateError(null);
                  setSwitcherView("create");
                }}
              >
                + Créer un foyer
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={mutationsDisabled}
                onClick={() => {
                  setJoinError(null);
                  setJoinInfo(null);
                  setSwitcherView("join");
                }}
              >
                Rejoindre un foyer
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => setSwitcherView("list")}
            >
              ← Retour
            </button>
          )
        }
      >
        {switcherView === "list" ? (
          <div className={styles.householdList} role="list">
            {households.map((h) => {
              const isSelected = h.id === activeHousehold.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  role="listitem"
                  className={`${styles.householdOption} ${isSelected ? styles.householdOptionActive : ""}`}
                  onClick={() => {
                    void switchHousehold(h.id);
                    closeSwitcher();
                  }}
                >
                  <div className={styles.householdOptionInfo}>
                    <span className={styles.householdOptionName}>{h.name}</span>
                    <span className={styles.meta}>
                      {h.role === "owner" ? "Propriétaire" : "Membre"}
                    </span>
                  </div>
                  {isSelected ? <CheckIcon className={styles.activeCheck} /> : null}
                </button>
              );
            })}
          </div>
        ) : switcherView === "create" ? (
          <form onSubmit={handleCreateHousehold} className={styles.formStack} noValidate>
            <label htmlFor="create-household-name" className={styles.label}>
              Nom du foyer
            </label>
            <input
              ref={createInputRef}
              id="create-household-name"
              name="householdName"
              type="text"
              autoComplete="off"
              aria-invalid={Boolean(createError)}
              aria-describedby={createError ? "create-error" : undefined}
              placeholder="Ex. Coloc, Parents…"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (createError) setCreateError(null);
              }}
              className={styles.input}
              disabled={busy}
            />
            {createError ? (
              <p id="create-error" className={styles.error} role="alert">
                {createError}
              </p>
            ) : null}
            <button
              type="submit"
              className={`${styles.primaryBtn} ${styles.fullWidthBtn}`}
              disabled={busy}
            >
              {busyAction === "create" ? "Création…" : "Créer le foyer"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className={styles.formStack} noValidate>
            <label htmlFor="join-household-code" className={styles.label}>
              Code d&apos;invitation
            </label>
            <input
              ref={joinInputRef}
              id="join-household-code"
              name="inviteCode"
              type="text"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(joinError)}
              aria-describedby={joinError ? "join-error" : undefined}
              placeholder="POP-XXXX…"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(e.target.value.toUpperCase());
                if (joinError) setJoinError(null);
                if (joinInfo) setJoinInfo(null);
              }}
              className={styles.input}
              disabled={busy}
            />
            {joinError ? (
              <p id="join-error" className={styles.error} role="alert">
                {joinError}
              </p>
            ) : null}
            {joinInfo ? (
              <p className={styles.info} role="status" aria-live="polite">
                {joinInfo}
              </p>
            ) : null}
            <button
              type="submit"
              className={`${styles.primaryBtn} ${styles.fullWidthBtn}`}
              disabled={busy}
            >
              {busyAction === "join" ? "Vérification…" : "Rejoindre le foyer"}
            </button>
          </form>
        )}
      </BottomSheet>

      {/* BottomSheet : Invitation du foyer actif */}
      <BottomSheet
        open={inviteSheetOpen}
        onClose={() => setInviteSheetOpen(false)}
        title={`Inviter dans « ${activeHousehold.name} »`}
      >
        {activeInvite ? (
          <div className={styles.inviteSheetBody}>
            <div className={styles.inviteCodeCard}>
              <span className={styles.inviteCodeLarge}>{activeInvite.code}</span>
              <span className={styles.meta}>{formatUsesCount(activeInvite.usesCount)}</span>
            </div>

            <p className={styles.meta}>
              Partagez ce code avec vos proches pour rejoindre ce foyer.
            </p>

            <div className={styles.invitePrimaryActions}>
              <button
                type="button"
                className={`${styles.secondaryBtn} ${styles.copyBtn}`}
                onClick={() => void handleCopyCode(activeInvite.code)}
              >
                {copiedState === "code" ? "Copié ✓" : "Copier"}
              </button>
              <button
                type="button"
                className={`${styles.primaryBtn} ${styles.shareBtn}`}
                onClick={() => void handleShareInvite(activeInvite.code)}
              >
                <ShareIcon className={styles.shareIcon} />
                <span>{copiedState === "share" ? "Lien copié ✓" : "Partager"}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.inviteSheetBody}>
            <p className={styles.meta}>
              {busyAction === "invite"
                ? "Génération du code…"
                : "Aucun code actif pour ce foyer."}
            </p>
            <button
              type="button"
              className={`${styles.primaryBtn} ${styles.fullWidthBtn}`}
              disabled={mutationsDisabled}
              onClick={() => void handleCreateInvite()}
            >
              {busyAction === "invite" ? "Génération…" : "Générer un code"}
            </button>
          </div>
        )}

        {inviteError ? (
          <p className={styles.error} role="alert">
            {inviteError}
          </p>
        ) : null}
      </BottomSheet>
    </main>
  );
}
