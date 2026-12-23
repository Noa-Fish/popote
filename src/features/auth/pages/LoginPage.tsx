import { useEffect, useRef, useState, type FormEvent } from "react";
import { useOnlineStatus } from "../../../app/useOnlineStatus";
import {
  MonitorIcon,
  PopoteLogoMark,
  SmartphoneIcon,
  TabletIcon,
} from "../../../components/ui/Icons";
import { usePwa } from "../../pwa/PwaContext";
import { useAuth } from "../AuthContext";
import styles from "./LoginPage.module.css";

export function LoginPage() {
  const { sendOtpCode, verifyOtpCode } = useAuth();
  const { isStandalone, deviceKind, canNativePrompt, openInstallSheet, triggerNativeInstall } =
    usePwa();
  const isOnline = useOnlineStatus();
  const [continueInBrowser, setContinueInBrowser] = useState(false);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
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
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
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
              <button type="submit" className={styles.submitBtn} disabled={busy || !isOnline}>
                {busy ? "Envoi en cours…" : "Recevoir mon code"}
              </button>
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
