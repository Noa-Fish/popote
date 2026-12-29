import qrcode from "qrcode-generator";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOnlineStatus } from "../../../app/useOnlineStatus";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  QrCodeIcon,
  RefreshCwIcon,
  ShareIcon,
  TrashIcon,
} from "../../../components/ui/Icons";
import {
  buildAppInviteShareText,
  buildAppInviteUrl,
  formatAppInviteLimits,
  type AppInviteLink,
  type HouseholdInvite,
} from "../../../domain/models/household";
import {
  createAppInviteLink,
  deleteAppInvite,
  listAppInvites,
  renameAppInvite,
  updateAppInviteLimits,
} from "../../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../../auth/AuthContext";
import styles from "./InviteUserSheet.module.css";

export interface SecondaryCodeInviteProps {
  activeInvite: HouseholdInvite | null;
  busy: boolean;
  error: string | null;
  copiedState: "code" | "share" | null;
  onGenerate: () => void;
  onCopyCode: (code: string) => void;
  onShareCode: (code: string) => void;
}

interface InviteUserSheetProps {
  open: boolean;
  onClose: () => void;
  mode: "app" | "household";
  household?: { id: string; name: string } | null;
  codeInvite?: SecondaryCodeInviteProps;
}

function formatUsesCount(count: number): string {
  if (count <= 0) return "0 utilisation";
  return `Utilisé ${count} fois`;
}

function LocalQrCode({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const parts: string[] = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          parts.push(`M${c},${r}h1v1h-1z`);
        }
      }
    }
    return { size: count, path: parts.join("") };
  }, [value]);

  return (
    <div className={styles.qrWrap}>
      <svg
        className={styles.qrSvg}
        viewBox={`-2 -2 ${size + 4} ${size + 4}`}
        role="img"
        aria-label="QR code d'invitation Popote"
        shapeRendering="crispEdges"
      >
        <rect x={-2} y={-2} width={size + 4} height={size + 4} fill="#ffffff" />
        <path d={path} fill="#1f1a17" />
      </svg>
      <p className={styles.meta}>Scannez avec l&apos;appareil photo pour ouvrir Popote</p>
    </div>
  );
}

export function InviteUserSheet({
  open,
  onClose,
  mode,
  household = null,
  codeInvite,
}: InviteUserSheetProps) {
  const { client, user } = useAuth();
  const isOnline = useOnlineStatus();

  const [includeHousehold, setIncludeHousehold] = useState(false);
  const [invitesByScope, setInvitesByScope] = useState<Record<string, AppInviteLink>>({});
  const [historyInvites, setHistoryInvites] = useState<AppInviteLink[]>([]);
  const [serverIsAdmin, setServerIsAdmin] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [draftLabel, setDraftLabel] = useState("");
  const [labelDrafts, setLabelDrafts] = useState<Record<string, string>>({});

  // Admin exact limit fields (used at creation AND auto-saved on update once created)
  const [usesInput, setUsesInput] = useState("1");
  const [usesUnlimited, setUsesUnlimited] = useState(false);
  const [durationInput, setDurationInput] = useState("24");
  const [durationUnit, setDurationUnit] = useState<"h" | "d">("h");
  const [durationUnlimited, setDurationUnlimited] = useState(false);

  const reqSeqRef = useRef(0);
  const updateSeqRef = useRef(0);

  const isAdmin =
    serverIsAdmin ||
    (user?.app_metadata as { role?: unknown } | undefined)?.role === "admin";
  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const attachToHousehold = Boolean(household) && (mode === "household" || includeHousehold);
  const targetHouseholdId = attachToHousehold ? household?.id ?? null : null;
  const targetHouseholdName = attachToHousehold ? household?.name ?? null : null;
  const scopeKey = targetHouseholdId ?? "__app__";
  const activeAppInvite = invitesByScope[scopeKey] ?? null;

  const getCurrentAdminLimits = useCallback((): {
    maxUses: number | null;
    expiresInHours: number | null;
  } => {
    const maxUses = usesUnlimited
      ? null
      : Math.min(1000, Math.max(1, Number.parseInt(usesInput, 10) || 1));
    const maxDur = durationUnit === "h" ? 87600 : 3650;
    const durVal = Math.min(maxDur, Math.max(1, Number.parseInt(durationInput, 10) || 24));
    const expiresInHours = durationUnlimited
      ? null
      : durationUnit === "d"
        ? durVal * 24
        : durVal;
    return { maxUses, expiresInHours };
  }, [usesUnlimited, usesInput, durationUnlimited, durationInput, durationUnit]);

  const syncAdminFieldsFromInvite = useCallback((invite: AppInviteLink) => {
    if (invite.maxUses === null) {
      setUsesUnlimited(true);
    } else {
      setUsesUnlimited(false);
      setUsesInput(String(invite.maxUses));
    }

    if (invite.expiresAt === null) {
      setDurationUnlimited(true);
    } else {
      setDurationUnlimited(false);
      const hours = Math.max(
        1,
        Math.round((new Date(invite.expiresAt).getTime() - Date.now()) / 3_600_000)
      );
      if (hours >= 48) {
        setDurationUnit("d");
        setDurationInput(String(Math.max(1, Math.round(hours / 24))));
      } else {
        setDurationUnit("h");
        setDurationInput(String(hours));
      }
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!client || !isOnline) return;
    try {
      const res = await listAppInvites(client, {
        householdId: mode === "household" ? household?.id ?? null : null,
      });
      setServerIsAdmin((prev) => prev || res.isAdmin);
      setHistoryInvites(res.invites);
    } catch {
      // Non-blocking history fetch
    }
  }, [client, isOnline, mode, household?.id]);

  const generateLink = useCallback(
    async (householdId: string | null, key: string): Promise<AppInviteLink | null> => {
      if (!client || !isOnline) return null;
      const seq = ++reqSeqRef.current;
      setGenerating(true);
      setError(null);
      setCopiedShare(false);
      try {
        const limits = isAdmin ? getCurrentAdminLimits() : {};
        const created = await createAppInviteLink(client, {
          householdId,
          label: draftLabel.trim(),
          ...limits,
        });
        if (reqSeqRef.current !== seq) return null;
        if (created.isAdmin) setServerIsAdmin(true);
        setInvitesByScope((prev) => ({ ...prev, [key]: created }));
        syncAdminFieldsFromInvite(created);
        setDraftLabel("");
        setLabelDrafts((prev) => ({ ...prev, [created.code]: created.label ?? "" }));
        setHistoryInvites((prev) => [
          created,
          ...prev.filter((item) => item.code !== created.code),
        ]);
        return created;
      } catch (err) {
        if (reqSeqRef.current !== seq) return null;
        setError(
          err instanceof Error ? err.message : "Impossible de générer le lien d'invitation."
        );
        return null;
      } finally {
        if (reqSeqRef.current === seq) {
          setGenerating(false);
        }
      }
    },
    [client, isOnline, isAdmin, draftLabel, getCurrentAdminLimits, syncAdminFieldsFromInvite]
  );

  useEffect(() => {
    if (!open) {
      reqSeqRef.current += 1;
      updateSeqRef.current += 1;
      setIncludeHousehold(false);
      setInvitesByScope({});
      setHistoryInvites([]);
      setGenerating(false);
      setQrOpen(false);
      setError(null);
      setCopiedShare(false);
      setDraftLabel("");
      setLabelDrafts({});
      setUsesInput("1");
      setUsesUnlimited(false);
      setDurationInput("24");
      setDurationUnit("h");
      setDurationUnlimited(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !client || !isOnline) return;
    void refreshHistory();
  }, [open, client, isOnline, refreshHistory]);

  useEffect(() => {
    if (activeAppInvite) {
      syncAdminFieldsFromInvite(activeAppInvite);
    }
  }, [activeAppInvite?.code, syncAdminFieldsFromInvite]);

  const title =
    mode === "household" && household
      ? `Inviter dans « ${household.name} »`
      : "Inviter un proche";

  const inviteUrl = activeAppInvite ? buildAppInviteUrl(activeAppInvite.code) : "";

  async function saveAdminLimits(patch: {
    maxUses?: number | null;
    expiresInHours?: number | null;
  }) {
    if (!client || !isOnline || !activeAppInvite || !isAdmin) return;
    const seq = ++updateSeqRef.current;
    const prevInvite = activeAppInvite;
    const optimistic: AppInviteLink = {
      ...prevInvite,
      maxUses: patch.maxUses !== undefined ? patch.maxUses : prevInvite.maxUses,
      expiresAt:
        patch.expiresInHours !== undefined
          ? patch.expiresInHours === null
            ? null
            : new Date(Date.now() + patch.expiresInHours * 3_600_000).toISOString()
          : prevInvite.expiresAt,
    };
    setError(null);
    setInvitesByScope((prev) => ({ ...prev, [scopeKey]: optimistic }));
    setHistoryInvites((prev) =>
      prev.map((item) => (item.code === optimistic.code ? optimistic : item))
    );

    try {
      const updated = await updateAppInviteLimits(client, {
        code: prevInvite.code,
        ...patch,
      });
      if (updateSeqRef.current !== seq) return;
      setInvitesByScope((prev) => ({ ...prev, [scopeKey]: updated }));
      setHistoryInvites((prev) =>
        prev.map((item) => (item.code === updated.code ? updated : item))
      );
    } catch (err) {
      if (updateSeqRef.current !== seq) return;
      setInvitesByScope((prev) => ({ ...prev, [scopeKey]: prevInvite }));
      setHistoryInvites((prev) =>
        prev.map((item) => (item.code === prevInvite.code ? prevInvite : item))
      );
      syncAdminFieldsFromInvite(prevInvite);
      setError(
        err instanceof Error ? err.message : "Impossible de mettre à jour les limites."
      );
    }
  }

  function commitUsesInput() {
    if (usesUnlimited) return;
    const parsed = Number.parseInt(usesInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setUsesInput(String(activeAppInvite?.maxUses ?? 1));
      return;
    }
    const clamped = Math.min(1000, parsed);
    setUsesInput(String(clamped));
    if (activeAppInvite && activeAppInvite.maxUses !== clamped) {
      void saveAdminLimits({ maxUses: clamped });
    }
  }

  function commitDurationInput(nextUnit: "h" | "d" = durationUnit) {
    if (durationUnlimited) return;
    const parsed = Number.parseInt(durationInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setDurationInput(nextUnit === "h" ? "24" : "1");
      return;
    }
    const maxVal = nextUnit === "h" ? 87600 : 3650;
    const clamped = Math.min(maxVal, parsed);
    setDurationInput(String(clamped));
    if (activeAppInvite) {
      const hours = nextUnit === "d" ? clamped * 24 : clamped;
      void saveAdminLimits({ expiresInHours: hours });
    }
  }

  async function handleQrToggle() {
    if (qrOpen) {
      setQrOpen(false);
      return;
    }
    if (activeAppInvite) {
      setQrOpen(true);
      return;
    }
    const created = await generateLink(targetHouseholdId, scopeKey);
    if (created) {
      setQrOpen(true);
    }
  }

  async function handleShareAction() {
    const invite = activeAppInvite ?? (await generateLink(targetHouseholdId, scopeKey));
    if (!invite) return;

    const text = buildAppInviteShareText({
      code: invite.code,
      householdName: targetHouseholdName,
    });
    const url = buildAppInviteUrl(invite.code);

    if (canNativeShare) {
      try {
        await navigator.share({
          title: targetHouseholdName
            ? `Invitation Popote — ${targetHouseholdName}`
            : "Invitation Popote",
          text,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setError(null);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setError(`Lien prêt (${invite.code}) — cliquez à nouveau pour copier : ${url}`);
    }
  }

  async function handleRenameInvite(code: string, rawLabel: string) {
    if (!client || !isOnline) return;
    const trimmed = rawLabel.trim().slice(0, 60);
    const currentItem =
      historyInvites.find((i) => i.code === code) ??
      Object.values(invitesByScope).find((i) => i.code === code);
    const prevLabel = (currentItem?.label ?? "").trim();
    if (trimmed === prevLabel) {
      setLabelDrafts((prev) => ({ ...prev, [code]: trimmed }));
      return;
    }

    setError(null);
    setLabelDrafts((prev) => ({ ...prev, [code]: trimmed }));
    setHistoryInvites((prev) =>
      prev.map((item) => (item.code === code ? { ...item, label: trimmed } : item))
    );
    setInvitesByScope((prev) => {
      const next = { ...prev };
      for (const [k, val] of Object.entries(next)) {
        if (val.code === code) next[k] = { ...val, label: trimmed };
      }
      return next;
    });

    try {
      const updated = await renameAppInvite(client, code, trimmed);
      setLabelDrafts((prev) => ({ ...prev, [code]: updated.label ?? "" }));
      setHistoryInvites((prev) =>
        prev.map((item) =>
          item.code === code ? { ...item, label: updated.label ?? "" } : item
        )
      );
      setInvitesByScope((prev) => {
        const next = { ...prev };
        for (const [k, val] of Object.entries(next)) {
          if (val.code === code) next[k] = { ...val, label: updated.label ?? "" };
        }
        return next;
      });
    } catch (err) {
      setLabelDrafts((prev) => ({ ...prev, [code]: prevLabel }));
      setHistoryInvites((prev) =>
        prev.map((item) => (item.code === code ? { ...item, label: prevLabel } : item))
      );
      setInvitesByScope((prev) => {
        const next = { ...prev };
        for (const [k, val] of Object.entries(next)) {
          if (val.code === code) next[k] = { ...val, label: prevLabel };
        }
        return next;
      });
      setError(
        err instanceof Error ? err.message : "Impossible de renommer ce lien."
      );
    }
  }

  async function handleDeleteInvite(code: string) {
    if (!client || !isOnline || !isAdmin) return;
    const prevHistory = historyInvites;
    const prevByScope = invitesByScope;
    setError(null);
    setHistoryInvites((prev) => prev.filter((item) => item.code !== code));
    setInvitesByScope((prev) => {
      const next = { ...prev };
      for (const [k, val] of Object.entries(next)) {
        if (val.code === code) {
          delete next[k];
          if (k === scopeKey) setQrOpen(false);
        }
      }
      return next;
    });

    try {
      await deleteAppInvite(client, code);
    } catch (err) {
      setHistoryInvites(prevHistory);
      setInvitesByScope(prevByScope);
      setError(
        err instanceof Error ? err.message : "Impossible de supprimer ce lien."
      );
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <div className={styles.stack}>
        <p className={styles.intro}>
          {mode === "household" && household
            ? "Partagez l'invitation ou faites scanner le QR code : le proche saisit son email et rejoint directement ce foyer."
            : "Partagez l'invitation ou faites scanner le QR code : le proche saisit son email puis se connecte avec un code à 6 chiffres."}
        </p>

        {mode === "app" && household ? (
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              className={styles.checkboxInput}
              checked={includeHousehold}
              onChange={(e) => {
                setIncludeHousehold(e.target.checked);
                setQrOpen(false);
              }}
              disabled={generating || !isOnline}
            />
            <span>Ajouter aussi au foyer « {household.name} »</span>
          </label>
        ) : null}

        {activeAppInvite ? (
          <div className={styles.inviteHighlightCard}>
            <div className={styles.secondaryCodeHead}>
              <span className={styles.codeText}>{activeAppInvite.code}</span>
              <span className={styles.meta}>
                {formatAppInviteLimits(activeAppInvite)}
              </span>
            </div>

            <input
              type="text"
              className={styles.labelInput}
              maxLength={60}
              enterKeyHint="done"
              aria-label={`Nom du lien ${activeAppInvite.code}`}
              placeholder="Nommer ce lien (ex. Pour Alex…)"
              value={labelDrafts[activeAppInvite.code] ?? activeAppInvite.label ?? ""}
              disabled={!isOnline}
              onChange={(e) =>
                setLabelDrafts((prev) => ({
                  ...prev,
                  [activeAppInvite.code]: e.target.value,
                }))
              }
              onBlur={(e) => void handleRenameInvite(activeAppInvite.code, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
            />

            {qrOpen && inviteUrl ? <LocalQrCode value={inviteUrl} /> : null}
          </div>
        ) : (
          <div className={styles.stack}>
            <input
              type="text"
              className={styles.labelInput}
              maxLength={60}
              enterKeyHint="done"
              aria-label="Nom du prochain lien"
              placeholder="Nom du lien (optionnel, ex. Pour Alex…)"
              value={draftLabel}
              disabled={!isOnline}
              onChange={(e) => setDraftLabel(e.target.value)}
            />
            {!isAdmin ? (
              <p className={styles.meta}>
                {generating
                  ? "Création du lien d'invitation…"
                  : "Lien valable 24 h · 1 utilisation (créé au clic ci-dessous)."}
              </p>
            ) : null}
          </div>
        )}

        <div className={styles.actionsRow}>
          <button
            type="button"
            className={`${styles.secondaryBtn} ${qrOpen ? styles.secondaryBtnActive : ""}`}
            aria-expanded={qrOpen}
            disabled={generating || !isOnline || !client}
            onClick={() => void handleQrToggle()}
          >
            <QrCodeIcon className={styles.shareIcon} />
            <span>QR code</span>
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            disabled={generating || !isOnline || !client}
            onClick={() => void handleShareAction()}
          >
            <ShareIcon className={styles.shareIcon} />
            <span>
              {generating
                ? "Création…"
                : copiedShare
                  ? "Copié ✓"
                  : canNativeShare
                    ? "Partager"
                    : "Copier l'invitation"}
            </span>
          </button>
        </div>

        {isAdmin ? (
          <div className={styles.adminCard}>
            <p className={styles.adminTitle}>Limites du lien (admin)</p>

            <div className={styles.limitRow}>
              <label htmlFor="admin-invite-max-uses" className={styles.limitLabel}>
                Utilisations
              </label>
              <div className={styles.limitControls}>
                <input
                  id="admin-invite-max-uses"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1000}
                  className={styles.numberInput}
                  value={usesUnlimited ? "" : usesInput}
                  placeholder="∞"
                  disabled={usesUnlimited || !isOnline}
                  onChange={(e) => setUsesInput(e.target.value)}
                  onBlur={commitUsesInput}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                />
                <button
                  type="button"
                  className={`${styles.miniPill} ${usesUnlimited ? styles.miniPillActive : ""}`}
                  disabled={!isOnline}
                  onClick={() => {
                    const next = !usesUnlimited;
                    setUsesUnlimited(next);
                    if (activeAppInvite) {
                      if (next) {
                        void saveAdminLimits({ maxUses: null });
                      } else {
                        const parsed = Math.max(1, Number.parseInt(usesInput, 10) || 1);
                        setUsesInput(String(parsed));
                        void saveAdminLimits({ maxUses: parsed });
                      }
                    }
                  }}
                >
                  Illimité
                </button>
              </div>
            </div>

            <div className={styles.limitRow}>
              <label htmlFor="admin-invite-duration" className={styles.limitLabel}>
                Durée
              </label>
              <div className={styles.limitControls}>
                <input
                  id="admin-invite-duration"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={durationUnit === "h" ? 87600 : 3650}
                  className={styles.numberInput}
                  value={durationUnlimited ? "" : durationInput}
                  placeholder="∞"
                  disabled={durationUnlimited || !isOnline}
                  onChange={(e) => setDurationInput(e.target.value)}
                  onBlur={() => commitDurationInput()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                />
                <button
                  type="button"
                  className={`${styles.miniPill} ${!durationUnlimited && durationUnit === "h" ? styles.miniPillActive : ""}`}
                  disabled={durationUnlimited || !isOnline}
                  onClick={() => {
                    setDurationUnit("h");
                    commitDurationInput("h");
                  }}
                >
                  h
                </button>
                <button
                  type="button"
                  className={`${styles.miniPill} ${!durationUnlimited && durationUnit === "d" ? styles.miniPillActive : ""}`}
                  disabled={durationUnlimited || !isOnline}
                  onClick={() => {
                    setDurationUnit("d");
                    commitDurationInput("d");
                  }}
                >
                  j
                </button>
                <button
                  type="button"
                  className={`${styles.miniPill} ${durationUnlimited ? styles.miniPillActive : ""}`}
                  disabled={!isOnline}
                  onClick={() => {
                    const next = !durationUnlimited;
                    setDurationUnlimited(next);
                    if (activeAppInvite) {
                      if (next) {
                        void saveAdminLimits({ expiresInHours: null });
                      } else {
                        const fallbackVal = durationUnit === "h" ? 24 : 1;
                        const parsed = Math.max(1, Number.parseInt(durationInput, 10) || fallbackVal);
                        setDurationInput(String(parsed));
                        const hours = durationUnit === "d" ? parsed * 24 : parsed;
                        void saveAdminLimits({ expiresInHours: hours });
                      }
                    }
                  }}
                >
                  Illimitée
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {activeAppInvite ? (
          <button
            type="button"
            className={styles.ghostBtn}
            disabled={generating || !isOnline}
            onClick={() => void generateLink(targetHouseholdId, scopeKey)}
          >
            <RefreshCwIcon className={styles.shareIcon} />
            <span>{generating ? "Génération…" : "Générer un nouveau lien"}</span>
          </button>
        ) : null}

        <section className={styles.historySection} aria-label="Suivi des invitations">
          <h3 className={styles.historyHeading}>Suivi des invitations</h3>
          {historyInvites.length > 0 ? (
            <ul className={styles.historyList}>
              {historyInvites.map((item) => {
                const creatorLabel = item.createdByName
                  ? item.createdByEmail
                    ? `${item.createdByName} (${item.createdByEmail})`
                    : item.createdByName
                  : item.createdByEmail || "";
                return (
                  <li key={item.code} className={styles.historyItem}>
                    <div className={styles.historyHead}>
                      <div className={styles.historyTitleGroup}>
                        <span className={styles.historyCode}>{item.code}</span>
                        <span className={styles.meta}>{formatAppInviteLimits(item)}</span>
                      </div>
                      {isAdmin ? (
                        <button
                          type="button"
                          className={styles.deleteIconBtn}
                          aria-label={`Supprimer le lien ${item.code}`}
                          disabled={!isOnline}
                          onClick={() => void handleDeleteInvite(item.code)}
                        >
                          <TrashIcon className={styles.deleteIcon} />
                        </button>
                      ) : null}
                    </div>
                    {isAdmin && creatorLabel ? (
                      <p className={styles.meta}>Créé par {creatorLabel}</p>
                    ) : null}
                    {item.canRename !== false ? (
                      <input
                        type="text"
                        className={styles.historyLabelInput}
                        maxLength={60}
                        enterKeyHint="done"
                        aria-label={`Renommer le lien ${item.code}`}
                        placeholder="Nommer ce lien (ex. Pour Alex…)"
                        value={labelDrafts[item.code] ?? item.label ?? ""}
                        disabled={!isOnline}
                        onChange={(e) =>
                          setLabelDrafts((prev) => ({
                            ...prev,
                            [item.code]: e.target.value,
                          }))
                        }
                        onBlur={(e) => void handleRenameInvite(item.code, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                      />
                    ) : item.label ? (
                      <p className={styles.meta}>{item.label}</p>
                    ) : null}
                    {item.redeemedEmails.length > 0 ? (
                      <div className={styles.emailChips}>
                        {item.redeemedEmails.map((em) => (
                          <span key={em} className={styles.emailChip}>
                            {em}
                          </span>
                        ))}
                      </div>
                    ) : item.usesCount > 0 ? (
                      <p className={styles.meta}>
                        Utilisé avant l&apos;activation du suivi par email.
                      </p>
                    ) : (
                      <p className={styles.meta}>
                        Personne n&apos;a encore rejoint via ce lien.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.meta}>Aucune invitation créée pour le moment.</p>
          )}
        </section>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}

        {mode === "household" && codeInvite ? (
          <>
            <div className={styles.divider}>Déjà sur Popote ?</div>
            <div className={styles.secondaryCodeBlock}>
              {codeInvite.activeInvite ? (
                <>
                  <div className={styles.secondaryCodeHead}>
                    <span className={styles.codeText}>{codeInvite.activeInvite.code}</span>
                    <span className={styles.meta}>
                      {formatUsesCount(codeInvite.activeInvite.usesCount)}
                    </span>
                  </div>
                  <p className={styles.meta}>
                    Code foyer à saisir dans « Rejoindre un foyer ».
                  </p>
                  <div className={styles.actionsRow}>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => codeInvite.onCopyCode(codeInvite.activeInvite!.code)}
                    >
                      {codeInvite.copiedState === "code" ? "Copié ✓" : "Copier"}
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => codeInvite.onShareCode(codeInvite.activeInvite!.code)}
                    >
                      <ShareIcon className={styles.shareIcon} />
                      <span>
                        {codeInvite.copiedState === "share" ? "Lien copié ✓" : "Partager"}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className={styles.meta}>
                    {codeInvite.busy
                      ? "Génération du code…"
                      : "Partagez un code POP-XXXX si le proche a déjà un compte."}
                  </p>
                  <button
                    type="button"
                    className={`${styles.secondaryBtn} ${styles.fullWidthBtn}`}
                    disabled={codeInvite.busy || !isOnline}
                    onClick={codeInvite.onGenerate}
                  >
                    {codeInvite.busy ? "Génération…" : "Générer un code foyer"}
                  </button>
                </>
              )}
              {codeInvite.error ? (
                <p className={styles.error} role="alert">
                  {codeInvite.error}
                </p>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </BottomSheet>
  );
}
