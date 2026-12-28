import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FridgeIcon,
  HeartIcon,
  PencilIcon,
  ShareIcon,
} from "../../../components/ui/Icons";
import { ProfileAvatar } from "../../../components/ui/ProfileAvatar";
import {
  formatMemberDisplayName,
  isValidInviteCode,
  SHARED_CATALOG_HOUSEHOLD_ID,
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
import { HouseholdEquipmentCard } from "../components/HouseholdEquipmentCard";
import { useHousehold } from "../HouseholdContext";
import styles from "./HouseholdPage.module.css";

type BusyAction = "create" | "rename" | "join" | "invite" | "danger" | null;
type SwitcherView = "list" | "create" | "join";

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
  const { setQuickFilter } = useRecipeFilters();
  const {
    activeHousehold,
    households,
    members,
    needsHousehold,
    isOnline,
    recipes,
    stockItems,
    favoriteIds,
    switchHousehold,
    createHousehold,
    renameHousehold,
    deleteHousehold,
    leaveHousehold,
    joinHouseholdByCode,
    refreshMembers,
    updateHouseholdEquipment,
  } = useHousehold();

  const [membersLoading, setMembersLoading] = useState(true);
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);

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
  const activeHouseholdIdRef = useRef(activeHousehold.id);
  activeHouseholdIdRef.current = activeHousehold.id;

  const busy = busyAction !== null;
  const mutationsDisabled = busy || !isOnline;
  const isOwner = activeHousehold.role === "owner";
  const canDelete = isOwner && activeHousehold.id !== SHARED_CATALOG_HOUSEHOLD_ID;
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
    setSwitcherOpen(false);
    setSwitcherView("list");
    setCreateError(null);
    setJoinError(null);
    setJoinInfo(null);
  }

  function handleOpenFavorites() {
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
            </div>
          </section>

          <HouseholdEquipmentCard
            recipes={recipes}
            excludedUtensils={activeHousehold.excludedUtensils ?? []}
            disabled={!isOnline || needsHousehold}
            onSave={async (next) => {
              await updateHouseholdEquipment(next);
            }}
          />

          {client && user ? (
            <>
              {/* 3. Carte Membres & Invitation */}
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
                      const isSelf = member.userId === user.id;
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
              </section>

              {/* 4. Carte Paramètres du foyer */}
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
