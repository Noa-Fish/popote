import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  isValidInviteCode,
  SHARED_CATALOG_HOUSEHOLD_ID,
  type HouseholdInvite,
  type HouseholdMember,
} from "../../../domain/models/household";
import {
  createHouseholdInvite,
  listHouseholdInvites,
  listHouseholdMembers,
  renewHouseholdInvite,
  revokeHouseholdInvite,
} from "../../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../HouseholdContext";
import styles from "./HouseholdPage.module.css";

type BusyAction = "create" | "rename" | "join" | "invite" | "danger" | null;

function formatUsesCount(count: number): string {
  if (count <= 0) return "0 utilisation";
  return `Utilisé ${count} fois`;
}

export function HouseholdPage() {
  const { client, user, signOut } = useAuth();
  const {
    activeHousehold,
    households,
    needsHousehold,
    switchHousehold,
    createHousehold,
    renameHousehold,
    deleteHousehold,
    leaveHousehold,
    joinHouseholdByCode,
  } = useHousehold();

  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);
  const [newName, setNewName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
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

  const busy = busyAction !== null;
  const isOwner = activeHousehold.role === "owner";
  const canDelete = isOwner && activeHousehold.id !== SHARED_CATALOG_HOUSEHOLD_ID;

  const loadDetails = useCallback(async () => {
    if (!client || !user || needsHousehold || activeHousehold.mode !== "cloud") {
      setMembers([]);
      setInvites([]);
      return;
    }
    try {
      const m = await listHouseholdMembers(client, activeHousehold.id);
      setMembers(m);
      if (isOwner) {
        const inv = await listHouseholdInvites(client, activeHousehold.id);
        setInvites(inv);
      } else {
        setInvites([]);
      }
    } catch {
      // Offline: keep last known state without blocking the page
    }
  }, [client, user, needsHousehold, activeHousehold.id, activeHousehold.mode, isOwner]);

  useEffect(() => {
    setEditingName(false);
    setConfirmDanger(null);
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
    setBusyAction("rename");
    setRenameError(null);
    try {
      await renameHousehold(activeHousehold.id, renameValue.trim());
      setEditingName(false);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : "Impossible de renommer le foyer.");
      renameInputRef.current?.focus();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmDanger() {
    setBusyAction("danger");
    setActionError(null);
    try {
      if (confirmDanger === "delete") {
        await deleteHousehold(activeHousehold.id);
      } else if (confirmDanger === "leave") {
        await leaveHousehold(activeHousehold.id);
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
      } else if (target) {
        setJoinInfo(`Vous avez rejoint « ${target.name} ».`);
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
    setBusyAction("invite");
    setInviteError(null);
    try {
      const inv = await createHouseholdInvite(client, activeHousehold.id, user.id);
      setInvites([inv]);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Impossible de générer un code.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRenewInvite(previousCode: string) {
    if (!client || !user) return;
    setBusyAction("invite");
    setInviteError(null);
    try {
      const inv = await renewHouseholdInvite(client, activeHousehold.id, user.id, previousCode);
      setInvites([inv]);
      setCopiedCode(null);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Impossible de renouveler le code.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevoke(code: string) {
    if (!client) return;
    setBusyAction("invite");
    setInviteError(null);
    try {
      await revokeHouseholdInvite(client, code);
      setInvites((prev) => prev.filter((i) => i.code !== code));
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Impossible de révoquer ce code.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setInviteError(null);
      setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 2000);
    } catch {
      setInviteError(`Copie manuelle du code : ${code}`);
    }
  }

  return (
    <main id="main-content" className={`container ${styles.page}`}>
      <h1 className={styles.title}>Foyer</h1>

      {needsHousehold ? (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Bienvenue sur Popote</h2>
          <p className={styles.meta}>
            Vous n&apos;appartenez encore à aucun foyer. Rejoignez un proche avec son code{" "}
            <strong>POP-XXXX</strong> ou créez votre propre foyer ci-dessous.
          </p>
        </section>
      ) : (
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <h2 className={styles.cardTitle}>{activeHousehold.name}</h2>
              <p className={styles.meta}>
                {isOwner ? "Propriétaire" : "Membre"}
                {members.length > 0
                  ? ` · ${members.length} membre${members.length > 1 ? "s" : ""}`
                  : ""}
              </p>
            </div>
            <span className={styles.badge}>Actif</span>
          </div>

          {households.length > 1 ? (
            <div className={styles.switchRow} role="group" aria-label="Changer de foyer">
              {households.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`${styles.pill} ${h.id === activeHousehold.id ? styles.pillActive : ""}`}
                  onClick={() => void switchHousehold(h.id)}
                >
                  {h.name}
                </button>
              ))}
            </div>
          ) : null}

          {client && user ? (
            <>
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
                    <button type="submit" className={styles.primaryBtn} disabled={busy}>
                      {busyAction === "rename" ? "Enregistrement…" : "Enregistrer"}
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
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
              ) : null}

              {confirmDanger ? (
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
              ) : !editingName ? (
                <div className={styles.actionsRow}>
                  {isOwner ? (
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      disabled={busy}
                      onClick={() => {
                        setRenameValue(activeHousehold.name);
                        setRenameError(null);
                        setEditingName(true);
                      }}
                    >
                      Renommer
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      disabled={busy}
                      onClick={() => setConfirmDanger("delete")}
                    >
                      Supprimer
                    </button>
                  ) : !isOwner ? (
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      disabled={busy}
                      onClick={() => setConfirmDanger("leave")}
                    >
                      Quitter
                    </button>
                  ) : null}
                </div>
              ) : null}

              {actionError ? (
                <p className={styles.error} role="alert">
                  {actionError}
                </p>
              ) : null}
            </>
          ) : null}
        </section>
      )}

      {client && user ? (
        <>
          {!needsHousehold && isOwner ? (
            <section className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <h2 className={styles.cardTitle}>Code d&apos;invitation</h2>
                  <p className={styles.meta}>
                    Valable jusqu&apos;à renouvellement ou révocation (utilisations illimitées).
                  </p>
                </div>
                {invites.length === 0 ? (
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => void handleCreateInvite()}
                    disabled={busy}
                  >
                    {busyAction === "invite" ? "Génération…" : "Générer un code"}
                  </button>
                ) : null}
              </div>

              {invites.map((inv) => (
                <div key={inv.code} className={styles.inviteRow}>
                  <div>
                    <span className={styles.inviteCode}>{inv.code}</span>
                    <span className={styles.meta}> · {formatUsesCount(inv.usesCount)}</span>
                  </div>
                  <div className={styles.inviteActions}>
                    <button
                      type="button"
                      className={`${styles.secondaryBtn} ${styles.copyBtn}`}
                      onClick={() => void handleCopy(inv.code)}
                    >
                      {copiedCode === inv.code ? "Copié ✓" : "Copier"}
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      disabled={busy}
                      onClick={() => void handleRenewInvite(inv.code)}
                    >
                      Renouveler
                    </button>
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      disabled={busy}
                      onClick={() => void handleRevoke(inv.code)}
                    >
                      Révoquer
                    </button>
                  </div>
                </div>
              ))}

              {inviteError ? (
                <p className={styles.error} role="alert">
                  {inviteError}
                </p>
              ) : null}
            </section>
          ) : null}

          <div className={styles.twoCols}>
            <section className={styles.card}>
              <div>
                <h2 className={styles.cardTitle}>Créer un foyer</h2>
                <p className={styles.meta}>Ex. Coloc, Parents, Maison de vacances.</p>
              </div>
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
                  placeholder="Ex. Coloc…"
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
                  className={needsHousehold ? styles.primaryBtn : styles.secondaryBtn}
                  disabled={busy}
                >
                  {busyAction === "create" ? "Création…" : "Créer le foyer"}
                </button>
              </form>
            </section>

            <section className={styles.card}>
              <div>
                <h2 className={styles.cardTitle}>Rejoindre un foyer</h2>
                <p className={styles.meta}>Saisissez le code partagé par un proche.</p>
              </div>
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
                <button type="submit" className={styles.secondaryBtn} disabled={busy}>
                  {busyAction === "join" ? "Vérification…" : "Rejoindre"}
                </button>
              </form>
            </section>
          </div>

          <section className={styles.card}>
            <div className={styles.cardHead}>
              <div>
                <h2 className={styles.cardTitle}>Compte</h2>
                <p className={styles.meta}>{user.email}</p>
              </div>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={() => void signOut()}
              >
                Se déconnecter
              </button>
            </div>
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
    </main>
  );
}
