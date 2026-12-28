import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FridgeIcon,
  HeartIcon,
  ShareIcon,
  SlidersHorizontalIcon,
} from "../../../components/ui/Icons";
import { ProfileAvatar } from "../../../components/ui/ProfileAvatar";
import {
  formatMemberDisplayName,
  isValidInviteCode,
  type HouseholdInvite,
} from "../../../domain/models/household";
import { isUrgentStockItem } from "../../../domain/services/stockService";
import {
  createHouseholdInvite,
  listHouseholdInvites,
} from "../../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../../auth/AuthContext";
import { useProfile } from "../../profile/ProfileContext";
import { useRecipeFilters } from "../../recipes/context/RecipeFiltersContext";
import { UtensilsShortcutIcon } from "../../../components/ui/PreferenceIcons";
import { useHousehold } from "../HouseholdContext";
import styles from "./HouseholdPage.module.css";

type BusyAction = "create" | "rename" | "join" | "invite" | "danger" | null;
type SwitcherView = "list" | "create" | "join" | "edit";

function formatUsesCount(count: number): string {
  if (count <= 0) return "0 utilisation";
  return `Utilisé ${count} fois`;
}

function formatStockCount(count: number): string {
  if (count <= 0) return "Aucun article";
  return count === 1 ? "1 article" : `${count} articles`;
}

function formatFavoritesCount(count: number): string {
  if (count <= 0) return "Aucune recette";
  return count === 1 ? "1 recette" : `${count} recettes`;
}

export function HouseholdPage() {
  const navigate = useNavigate();
  const { client, user } = useAuth();
  const { profile } = useProfile();
  const { setQuickFilter, setSearchQuery, resetAdvancedFilters } = useRecipeFilters();
  const {
    activeHousehold,
    households,
    members,
    needsHousehold,
    isOnline,
    stockItems,
    favoriteIds,
    switchHousehold,
    createHousehold,
    renameHousehold,
    deleteHousehold,
    leaveHousehold,
    joinHouseholdByCode,
    refreshMembers,
  } = useHousehold();

  const [membersLoading, setMembersLoading] = useState(true);
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherView, setSwitcherView] = useState<SwitcherView>("list");
  const [pendingHouseholdId, setPendingHouseholdId] = useState<string | null>(null);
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
  const activeHouseholdIdRef = useRef(activeHousehold.id);
  activeHouseholdIdRef.current = activeHousehold.id;

  const busy = busyAction !== null;
  const mutationsDisabled = busy || !isOnline;
  const isOwner = activeHousehold.role === "owner";
  const activeInvite = invites[0] ?? null;

  const urgentStockCount = useMemo(
    () => stockItems.filter((item) => isUrgentStockItem(item)).length,
    [stockItems]
  );

  const loadDetails = useCallback(async () => {
    const targetHouseholdId = activeHousehold.id;
    if (!client || !user || needsHousehold || activeHousehold.mode !== "cloud") {
      setInvites([]);
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    try {
      await refreshMembers();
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
  }, [client, user, needsHousehold, activeHousehold.id, activeHousehold.mode, isOwner, refreshMembers]);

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
    if (pendingHouseholdId && pendingHouseholdId !== activeHousehold.id) {
      void switchHousehold(pendingHouseholdId);
    }
    setPendingHouseholdId(null);
    setSwitcherOpen(false);
    setSwitcherView("list");
    setCreateError(null);
    setJoinError(null);
    setJoinInfo(null);
  }

  function handleOpenFavorites() {
    resetAdvancedFilters({ disableMyTastes: true });
    setSearchQuery("");
    setQuickFilter("favs");
    navigate("/");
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
      setEditingName(false);
      setRenameError(null);
      setPendingHouseholdId(null);
      if (switcherView === "edit") {
        setSwitcherView("list");
      }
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

          {/* 2. Raccourcis du foyer */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Raccourcis du foyer</h2>
            <div className={styles.settingsList}>
              <Link to="/stock" className={styles.shortcutRow}>
                <span className={styles.shortcutLead}>
                  <span className={styles.shortcutIconWrap}>
                    <FridgeIcon className={styles.shortcutIcon} />
                  </span>
                  <span className={styles.shortcutText}>
                    <span className={styles.shortcutTitle}>Stock du foyer</span>
                    <span className={styles.shortcutMeta}>
                      {formatStockCount(stockItems.length)}
                    </span>
                  </span>
                </span>
                <span className={styles.shortcutTrail}>
                  {urgentStockCount > 0 ? (
                    <span
                      className={styles.urgentBadge}
                      aria-label={`${urgentStockCount} aliment${urgentStockCount > 1 ? "s" : ""} à DLC proche`}
                    >
                      {urgentStockCount > 9 ? "9+" : urgentStockCount}
                    </span>
                  ) : null}
                  <ChevronRightIcon className={styles.shortcutChevron} />
                </span>
              </Link>

              <button
                type="button"
                className={styles.shortcutRow}
                onClick={handleOpenFavorites}
              >
                <span className={styles.shortcutLead}>
                  <span className={styles.shortcutIconWrap}>
                    <span className={styles.shortcutIcon}>
                      <HeartIcon />
                    </span>
                  </span>
                  <span className={styles.shortcutText}>
                    <span className={styles.shortcutTitle}>Favoris du foyer</span>
                    <span className={styles.shortcutMeta}>
                      {formatFavoritesCount(favoriteIds.size)}
                    </span>
                  </span>
                </span>
                <span className={styles.shortcutTrail}>
                  <ChevronRightIcon className={styles.shortcutChevron} />
                </span>
              </button>

              <Link to="/foyer/equipements" className={styles.shortcutRow}>
                <span className={styles.shortcutLead}>
                  <span className={styles.shortcutIconWrap}>
                    <UtensilsShortcutIcon className={styles.shortcutIcon} />
                  </span>
                  <span className={styles.shortcutText}>
                    <span className={styles.shortcutTitle}>Équipements</span>
                    <span className={styles.shortcutMeta}>
                      {(activeHousehold.excludedUtensils?.length ?? 0) === 0
                        ? "Tous disponibles"
                        : `${activeHousehold.excludedUtensils!.length} absent${activeHousehold.excludedUtensils!.length > 1 ? "s" : ""}`}
                    </span>
                  </span>
                </span>
                <span className={styles.shortcutTrail}>
                  <ChevronRightIcon className={styles.shortcutChevron} />
                </span>
              </Link>
            </div>
          </section>

          {!client || !user ? (
            <section className={styles.card}>
              <p className={styles.meta}>
                Mode local actif (Supabase non configuré). Les fonctionnalités multi-foyers
                nécessitent une connexion cloud.
              </p>
            </section>
          ) : null}
        </>
      )}

      {/* BottomSheet : Switcher de foyers / Créer / Rejoindre / Modifier */}
      <BottomSheet
        open={switcherOpen}
        onClose={closeSwitcher}
        title={switcherView === "edit" ? `Gérer « ${activeHousehold.name} »` : switcherTitle}
        footer={
          switcherView === "list" ? (
            pendingHouseholdId && pendingHouseholdId !== activeHousehold.id ? (
              <button
                type="button"
                className={`${styles.primaryBtn} ${styles.fullWidthBtn}`}
                onClick={closeSwitcher}
              >
                Passer à ce foyer
              </button>
            ) : (
              <div className={styles.sheetFooterSplit}>
                <button
                  type="button"
                  className={styles.primaryBtn}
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
            )
          ) : switcherView === "edit" && isOwner ? (
            <div className={styles.sheetFooterBetween}>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => {
                  setEditingName(false);
                  setConfirmDanger(null);
                  setActionError(null);
                  setRenameError(null);
                  setSwitcherView("list");
                }}
              >
                ← Retour
              </button>
              <button
                type="button"
                className={styles.dangerTextLink}
                disabled={mutationsDisabled}
                onClick={() => setConfirmDanger("delete")}
              >
                Supprimer ce foyer
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => {
                setEditingName(false);
                setConfirmDanger(null);
                setActionError(null);
                setRenameError(null);
                setSwitcherView("list");
              }}
            >
              ← Retour
            </button>
          )
        }
      >
        {switcherView === "list" ? (
          <div className={styles.householdList} role="list">
            {households.map((h) => {
              const selectedId = pendingHouseholdId ?? activeHousehold.id;
              const isSelected = h.id === selectedId;
              return (
                <div
                  key={h.id}
                  role="listitem"
                  className={`${styles.householdOption} ${isSelected ? styles.householdOptionActive : ""}`}
                >
                  <button
                    type="button"
                    style={{
                      flex: 1,
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      textAlign: "left",
                      cursor: "pointer",
                      color: "inherit",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                    onClick={() => {
                      setPendingHouseholdId(h.id);
                    }}
                  >
                    <div className={styles.householdOptionInfo}>
                      <span className={styles.householdOptionName}>{h.name}</span>
                      <span className={styles.meta}>
                        {h.role === "owner" ? "Propriétaire" : "Membre"}
                      </span>
                    </div>
                  </button>
                  {isSelected && client && user ? (
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      aria-label={`Modifier ${h.name}`}
                      disabled={mutationsDisabled}
                      style={{ minWidth: 44, padding: 8 }}
                      onClick={() => {
                        setRenameValue(activeHousehold.name);
                        setRenameError(null);
                        setActionError(null);
                        setConfirmDanger(null);
                        setEditingName(false);
                        setSwitcherView("edit");
                      }}
                    >
                      <SlidersHorizontalIcon className={styles.settingIcon} />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : switcherView === "edit" ? (
          <div className={styles.formStack}>
            {isOwner ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  renameInputRef.current?.blur();
                  void handleRenameSubmit(e);
                }}
                className={styles.formStack}
                noValidate
              >
                <label htmlFor="rename-household-input" className={styles.label}>
                  Nom du foyer
                </label>
                <input
                  ref={renameInputRef}
                  id="rename-household-input"
                  name="renameHousehold"
                  type="text"
                  autoComplete="off"
                  enterKeyHint="done"
                  aria-invalid={Boolean(renameError)}
                  aria-describedby={renameError ? "rename-error" : undefined}
                  value={renameValue}
                  onChange={(e) => {
                    setRenameValue(e.target.value);
                    if (renameError) setRenameError(null);
                  }}
                  onBlur={() => {
                    const trimmed = renameValue.trim();
                    if (!trimmed || trimmed === activeHousehold.name.trim() || mutationsDisabled) {
                      return;
                    }
                    void renameHousehold(activeHousehold.id, trimmed)
                      .then(() => {
                        setRenameValue(trimmed);
                        setRenameError(null);
                      })
                      .catch((err) => {
                        setRenameError(
                          err instanceof Error
                            ? err.message
                            : "Impossible de renommer le foyer."
                        );
                      });
                  }}
                  placeholder="Ex. Maison…"
                  className={styles.input}
                  disabled={mutationsDisabled}
                />
                {renameError ? (
                  <p id="rename-error" className={styles.error} role="alert">
                    {renameError}
                  </p>
                ) : null}
              </form>
            ) : null}

            <div className={styles.formStack} style={{ marginTop: 8 }}>
              <div className={styles.cardHead}>
                <h3 className={styles.label} style={{ margin: 0 }}>
                  Membres &amp; invitation
                </h3>
                {members.length > 0 ? (
                  <span className={styles.countPill}>{members.length}</span>
                ) : null}
              </div>

              {members.length > 0 ? (
                <ul className={styles.memberList}>
                  {members.map((member) => {
                    const isSelf = member.userId === user?.id;
                    const effectiveFirstName =
                      isSelf && profile ? profile.firstName || member.firstName : member.firstName;
                    const effectiveAvatarUrl =
                      isSelf && profile ? profile.avatarUrl : member.avatarUrl;
                    const displayName = formatMemberDisplayName({
                      firstName: effectiveFirstName,
                      email: member.email,
                    });
                    const showEmailSub =
                      Boolean(member.email) &&
                      displayName.toLowerCase() !== member.email?.toLowerCase();
                    return (
                      <li key={member.userId} className={styles.memberRow}>
                        <div className={styles.memberLead}>
                          <ProfileAvatar
                            avatarUrl={effectiveAvatarUrl}
                            firstName={effectiveFirstName}
                            size="sm"
                          />
                          <div className={styles.memberIdentity}>
                            <div className={styles.memberNameRow}>
                              <span className={styles.memberName}>{displayName}</span>
                              {isSelf ? <span className={styles.selfTag}>Vous</span> : null}
                            </div>
                            {showEmailSub ? (
                              <span className={styles.memberEmail}>{member.email}</span>
                            ) : null}
                          </div>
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
            </div>

            {!isOwner ? (
              confirmDanger === "leave" ? (
                <div className={styles.confirmBox}>
                  <p className={styles.meta}>
                    Quitter « {activeHousehold.name} » ? Vous pourrez revenir avec son code.
                  </p>
                  <div className={styles.actionsRow}>
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      disabled={busy}
                      onClick={() => void handleConfirmDanger()}
                    >
                      {busyAction === "danger" ? "En cours…" : "Confirmer"}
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
                <button
                  type="button"
                  className={`${styles.settingRow} ${styles.settingDanger}`}
                  disabled={mutationsDisabled}
                  onClick={() => setConfirmDanger("leave")}
                >
                  <span>Quitter « {activeHousehold.name} »</span>
                </button>
              )
            ) : null}

            {actionError ? (
              <p className={styles.error} role="alert">
                {actionError}
              </p>
            ) : null}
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

      <BottomSheet
        open={confirmDanger === "delete" && isOwner}
        onClose={() => {
          if (!busy) setConfirmDanger(null);
        }}
        title={`Supprimer « ${activeHousehold.name} » ?`}
        footer={
          <div className={styles.sheetFooterSplit}>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={busy}
              onClick={() => setConfirmDanger(null)}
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
              disabled={busy}
              onClick={() => void handleConfirmDanger()}
            >
              {busyAction === "danger" ? "Suppression…" : "Supprimer"}
            </button>
          </div>
        }
      >
        <p className={styles.meta} style={{ margin: 0 }}>
          Cette action supprimera définitivement le foyer et ses données partagées (stock, favoris et notes).
        </p>
        {actionError ? (
          <p className={styles.error} role="alert" style={{ marginTop: 12 }}>
            {actionError}
          </p>
        ) : null}
      </BottomSheet>
    </main>
  );
}
