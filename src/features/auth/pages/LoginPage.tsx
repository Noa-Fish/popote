import { useEffect, useRef, useState, type FormEvent } from "react";
import { useOnlineStatus } from "../../../app/useOnlineStatus";
import {
  MonitorIcon,
  PopoteLogoMark,
  SmartphoneIcon,
  TabletIcon,
} from "../../../components/ui/Icons";
import {
  isValidAppInviteCode,
  normalizeAppInviteCode,
} from "../../../domain/models/household";
import { redeemAppInvite } from "../../../storage/adapters/supabase/householdCloudService";
import { usePwa } from "../../pwa/PwaContext";
import { useAuth } from "../AuthContext";
import styles from "./LoginPage.module.css";

const PENDING_APP_INVITE_KEY = "popote_pending_app_invite";

function readInitialInviteCode(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("invite");
    if (fromUrl) {
      const normalized = normalizeAppInviteCode(fromUrl);
      if (isValidAppInviteCode(normalized)) {
        localStorage.setItem(PENDING_APP_INVITE_KEY, normalized);
        params.delete("invite");
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", nextUrl);
        return normalized;
      }
    }
    const stored = localStorage.getItem(PENDING_APP_INVITE_KEY) ?? "";
    const normalized = normalizeAppInviteCode(stored);
    return isValidAppInviteCode(normalized) ? normalized : "";
  } catch {
    return "";
  }
}

function clearPendingInviteCode(): void {
  try {
    localStorage.removeItem(PENDING_APP_INVITE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function LoginPage() {
  const { client, sendOtpCode, verifyOtpCode } = useAuth();
  const { isStandalone, deviceKind, canNativePrompt, openInstallSheet, triggerNativeInstall } =
    usePwa();
  const isOnline = useOnlineStatus();
  const [initialInvite] = useState<string>(() => readInitialInviteCode());
  const [inviteCode, setInviteCode] = useState(initialInvite);
  const [showInviteField, setShowInviteField] = useState(Boolean(initialInvite));
  const [continueInBrowser, setContinueInBrowser] = useState(false);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const inviteInputRef = useRef<HTMLInputElement | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  const showInstallFirst = !isStandalone && !continueInBrowser;
  const DeviceIcon =
    deviceKind === "desktop"
      ? MonitorIcon
      : deviceKind === "tablet"
        ? TabletIcon
        : SmartphoneIcon;

  useEffect(() => {
    if (
      !showInstallFirst &&
      step === "code" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: fine)").matches
    ) {
      codeInputRef.current?.focus();
    }
  }, [showInstallFirst, step]);

  async function handleSendCode(e: FormEvent) {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) {
      setError("Entrez une adresse email valide.");
      emailInputRef.current?.focus();
      return;
    }

    const trimmedInvite = inviteCode.trim();
    if (showInviteField && trimmedInvite) {
      if (!isValidAppInviteCode(trimmedInvite)) {
        setError("Code d'invitation invalide (format attendu : INV-XXXXXX).");
        inviteInputRef.current?.focus();
        return;
      }
    }

    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (client && showInviteField && trimmedInvite) {
        await redeemAppInvite(client, { code: trimmedInvite, email: cleaned });
        clearPendingInviteCode();
        setInviteCode("");
        setShowInviteField(false);
      }
      await sendOtpCode(cleaned);
      setEmail(cleaned);
      setStep("code");
      setInfo(`Un code à 6 chiffres a été envoyé à ${cleaned}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'envoyer le code.");
      emailInputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCode(e: FormEvent) {
    e.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError("Saisissez les 6 chiffres reçus par email.");
      codeInputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyOtpCode(email, digits);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code invalide ou expiré.");
      codeInputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  if (showInstallFirst) {
    return (
      <main id="main-content" className={styles.page}>
        <div className={styles.stack}>
          <section className={styles.card} aria-labelledby="install-first-title">
            <PopoteLogoMark className={styles.logo} width={64} height={64} />
            <h1 id="install-first-title" className={styles.title}>
              popote
            </h1>
            <p className={styles.subtitle}>
              Installez d&apos;abord Popote sur cet appareil pour un accès direct en plein écran,
              même hors ligne, sans devoir vous reconnecter.
            </p>
            {inviteCode ? (
              <p className={styles.inviteNotice} role="status">
                Invitation détectée : <strong>{inviteCode}</strong> (gardez ce code sous la main
                après installation).
              </p>
            ) : null}
            <button
              type="button"
              className={`${styles.submitBtn} ${styles.installPrimaryBtn}`}
              onClick={() => {
                if (canNativePrompt) {
                  void triggerNativeInstall();
                } else {
                  openInstallSheet();
                }
              }}
            >
              <DeviceIcon className={styles.installIcon} />
              <span>{canNativePrompt ? "Installer Popote" : "Voir comment installer"}</span>
            </button>
          </section>

          <button
            type="button"
            className={styles.installLink}
            onClick={() => setContinueInBrowser(true)}
          >
            Continuer dans le navigateur
          </button>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.stack}>
        <section className={styles.card} aria-labelledby="login-title">
          <PopoteLogoMark className={styles.logo} width={64} height={64} />
          <h1 id="login-title" className={styles.title}>
            popote
          </h1>
          <p className={styles.subtitle}>
            Accès privé réservé au foyer. Connectez-vous avec le code à 6 chiffres envoyé par
            email : la session reste active sur cet appareil.
          </p>

          {!isOnline ? (
            <p className={styles.offlineNotice} role="status" aria-live="polite">
              Mode hors ligne — une connexion est requise pour vous connecter.
            </p>
          ) : null}

          {step === "email" ? (
            <form onSubmit={handleSendCode} className={styles.form} noValidate>
              <label className={styles.label} htmlFor="login-email">
                Votre adresse email
              </label>
              <input
                ref={emailInputRef}
                id="login-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="vous@exemple.com…"
                className={styles.input}
                disabled={busy}
              />

              {showInviteField ? (
                <>
                  <label className={styles.label} htmlFor="login-invite-code">
                    Code d&apos;invitation
                  </label>
                  <input
                    ref={inviteInputRef}
                    id="login-invite-code"
                    name="inviteCode"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={inviteCode}
                    onChange={(e) => {
                      setInviteCode(e.target.value.toUpperCase());
                      if (error) setError(null);
                    }}
                    placeholder="INV-XXXXXX"
                    className={styles.input}
                    disabled={busy}
                  />
                </>
              ) : null}

              <button type="submit" className={styles.submitBtn} disabled={busy || !isOnline}>
                {busy ? "Envoi en cours…" : "Recevoir mon code"}
              </button>

              {!showInviteField ? (
                <button
                  type="button"
                  className={styles.linkBtn}
                  disabled={busy}
                  onClick={() => {
                    setShowInviteField(true);
                    setError(null);
                  }}
                >
                  J&apos;ai un code d&apos;invitation
                </button>
              ) : null}
            </form>
          ) : (
            <form onSubmit={handleVerifyCode} className={styles.form} noValidate>
              <label className={styles.label} htmlFor="login-code">
                Code à 6 chiffres
              </label>
              <input
                ref={codeInputRef}
                id="login-code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                spellCheck={false}
                maxLength={6}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (error) setError(null);
                }}
                placeholder="123456"
                className={`${styles.input} ${styles.codeInput}`}
                disabled={busy}
              />
              <button type="submit" className={styles.submitBtn} disabled={busy}>
                {busy ? "Vérification…" : "Se connecter"}
              </button>
              <div className={styles.linksRow}>
                <button
                  type="button"
                  className={styles.linkBtn}
                  disabled={busy}
                  onClick={() => {
                    setStep("email");
                    setCode("");
                    setError(null);
                    setInfo(null);
                  }}
                >
                  Changer d&apos;email
                </button>
                <button
                  type="button"
                  className={styles.linkBtn}
                  disabled={busy}
                  onClick={handleSendCode}
                >
                  Renvoyer le code
                </button>
              </div>
            </form>
          )}

          {info ? (
            <p className={styles.info} role="status" aria-live="polite">
              {info}
            </p>
          ) : null}
          {error ? (
            <p id="login-error" className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
        </section>

        {!isStandalone ? (
          <button type="button" className={styles.installLink} onClick={openInstallSheet}>
            <DeviceIcon className={styles.installIcon} />
            <span>Comment installer l&apos;application ?</span>
          </button>
        ) : null}
      </div>
    </main>
  );
}
