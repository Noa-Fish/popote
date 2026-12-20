import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  isValidInviteCode,
  type HouseholdInvite,
  type HouseholdMember,
} from "../../../domain/models/household";
import {
  createHouseholdInvite,
  listHouseholdInvites,
  listHouseholdMembers,
  revokeHouseholdInvite,
} from "../../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../HouseholdContext";
import styles from "./HouseholdPage.module.css";

export function HouseholdPage() {
  const { client, user, signOut } = useAuth();
  const {
    activeHousehold,
    households,
    switchHousehold,
    createHousehold,
    joinHouseholdByCode,
  } = useHousehold();

  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);
  const [newName, setNewName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwner = activeHousehold.role === "owner";

  const loadDetails = useCallback(async () => {
    if (!client || !user || activeHousehold.mode !== "cloud") return;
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
  }, [client, user, activeHousehold.id, activeHousehold.mode, isOwner]);

  useEffect(() => {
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
    setMessage(null);
    try {
      const created = await createHousehold(newName.trim());
      setNewName("");
      setMessage(`Foyer « ${created.name} » créé et activé.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de créer le foyer.");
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
    setMessage(null);
    try {
      const joined = await joinHouseholdByCode(inviteCode);
      setInviteCode("");
      setMessage(joined ? `Vous avez rejoint « ${joined.name} ».` : "Foyer rejoint.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code invalide ou expiré.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvite() {
    if (!client || !user) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const inv = await createHouseholdInvite(client, activeHousehold.id, user.id);
      setInvites((prev) => [inv, ...prev]);
      setMessage(`Code généré : ${inv.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de générer un code.");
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
      setMessage(`Code ${code} révoqué.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de révoquer ce code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setMessage(`Code ${code} copié !`);
    } catch {
      setMessage(`Code : ${code}`);
    }
  }

  return (
    <main className={`container ${styles.page}`}>
      <h1 className={styles.title}>Foyer</h1>

      {message ? <p className={styles.info}>{message}</p> : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <section className={styles.card}>
        <div className={styles.cardHead}>
          <div>
            <h2 className={styles.cardTitle}>{activeHousehold.name}</h2>
            <p className={styles.meta}>
              {isOwner ? "Propriétaire" : "Membre"}
              {members.length > 0 ? ` · ${members.length} membre${members.length > 1 ? "s" : ""}` : ""}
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
      </section>

      {client && user ? (
        <>
          {isOwner ? (
            <section className={styles.card}>
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Invitations</h2>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => void handleCreateInvite()}
                  disabled={busy}
                >
                  Générer un code
                </button>
              </div>
              {invites.length === 0 ? (
                <p className={styles.meta}>
                  Aucun code actif. Générez un code <strong>POP-XXXX</strong> valable 7 jours.
                </p>
              ) : (
                <ul className={styles.inviteList}>
                  {invites.map((inv) => (
                    <li key={inv.code} className={styles.inviteRow}>
                      <div>
                        <span className={styles.inviteCode}>{inv.code}</span>
                        <span className={styles.meta}>
                          {" "}
                          · {inv.usesCount}/{inv.maxUses} util.
                        </span>
                      </div>
                      <div className={styles.inviteActions}>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={() => void handleCopy(inv.code)}
                        >
                          Copier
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
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Créer ou rejoindre un foyer</h2>
            <form onSubmit={handleCreateHousehold} className={styles.formRow}>
              <input
                type="text"
                placeholder="Nom du nouveau foyer"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className={styles.input}
                disabled={busy}
              />
              <button type="submit" className={styles.primaryBtn} disabled={busy}>
                Créer
              </button>
            </form>
            <form onSubmit={handleJoin} className={styles.formRow}>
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
