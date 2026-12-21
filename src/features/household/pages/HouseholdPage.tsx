import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    void loadDetails();
  }, [loadDetails]);

  async function handleCreateHousehold(e: FormEvent) {
    e.preventDefault();
    if (newName.trim().length < 2) {
      setError("Le nom du foyer doit contenir au moins 2 caractères.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createHousehold(newName.trim());
      setNewName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de créer le foyer.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRenameSubmit(e: FormEvent) {
    e.preventDefault();
    if (renameValue.trim().length < 2) {
      setError("Le nom du foyer doit contenir au moins 2 caractères.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await renameHousehold(activeHousehold.id, renameValue.trim());
      setEditingName(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de renommer le foyer.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDanger() {
    setBusy(true);
    setError(null);
    try {
      if (confirmDanger === "delete") {
        await deleteHousehold(activeHousehold.id);
      } else if (confirmDanger === "leave") {
        await leaveHousehold(activeHousehold.id);
      }
      setConfirmDanger(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible pour ce foyer.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!isValidInviteCode(inviteCode)) {
      setError("Format attendu : POP-XXXX (ex. POP-7K2M).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await joinHouseholdByCode(inviteCode);
      setInviteCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code invalide ou révoqué.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvite() {
    if (!client || !user) return;
    setBusy(true);
    setError(null);
    try {
      const inv = await createHouseholdInvite(client, activeHousehold.id, user.id);
      setInvites([inv]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de générer un code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRenewInvite(previousCode: string) {
    if (!client || !user) return;
    setBusy(true);
    setError(null);
    try {
      const inv = await renewHouseholdInvite(client, activeHousehold.id, user.id, previousCode);
      setInvites([inv]);
      setCopiedCode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de renouveler le code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(code: string) {
    if (!client) return;
    setBusy(true);
    setError(null);
    try {
      await revokeHouseholdInvite(client, code);
      setInvites((prev) => prev.filter((i) => i.code !== code));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de révoquer ce code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 2000);
    } catch {
      setError(`Copie manuelle du code : ${code}`);
    }
  }

  return (
    <main className={`container ${styles.page}`}>
      <h1 className={styles.title}>Foyer</h1>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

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
                <form onSubmit={handleRenameSubmit} className={styles.formRow} noValidate>
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    placeholder="Nouveau nom du foyer"
                    className={styles.input}
                    disabled={busy}
                    autoFocus
                  />
                  <button type="submit" className={styles.primaryBtn} disabled={busy}>
                    Enregistrer
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={busy}
                    onClick={() => setEditingName(false)}
                  >
                    Annuler
                  </button>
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
                      {confirmDanger === "delete" ? "Confirmer la suppression" : "Confirmer"}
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
                <div className={styles.actionsRow}>
                  {isOwner ? (
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      disabled={busy}
                      onClick={() => {
                        setRenameValue(activeHousehold.name);
                        setEditingName((prev) => !prev);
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
              )}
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
                    Générer un code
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
                      className={styles.secondaryBtn}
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
            </section>
          ) : null}

          <div className={styles.twoCols}>
            <section className={styles.card}>
              <div>
                <h2 className={styles.cardTitle}>Créer un foyer</h2>
                <p className={styles.meta}>Ex. Coloc, Parents, Maison de vacances.</p>
              </div>
              <form onSubmit={handleCreateHousehold} className={styles.formStack} noValidate>
                <input
                  type="text"
                  placeholder="Nom du foyer"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={styles.input}
                  disabled={busy}
                />
                <button type="submit" className={styles.primaryBtn} disabled={busy}>
                  Créer le foyer
                </button>
              </form>
            </section>

            <section className={styles.card}>
              <div>
                <h2 className={styles.cardTitle}>Rejoindre un foyer</h2>
                <p className={styles.meta}>Saisissez le code partagé par un proche.</p>
              </div>
              <form onSubmit={handleJoin} className={styles.formStack} noValidate>
                <input
                  type="text"
                  placeholder="Code POP-XXXX"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className={styles.input}
                  disabled={busy}
                />
                <button type="submit" className={styles.secondaryBtn} disabled={busy}>
                  Rejoindre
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
