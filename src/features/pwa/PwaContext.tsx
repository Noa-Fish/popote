import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RELEASES } from "../../data/whatsNew";
import {
  detectInstallPlatform,
  evaluateWhatsNewState,
  isRunningStandalone,
  PWA_BANNER_DISMISSED_KEY,
  readLocalFlag,
  WHATS_NEW_SEEN_KEY,
  writeLocalFlag,
  type InstallPlatform,
} from "../../domain/services/pwaService";
import { PwaInstallSheet } from "./components/PwaInstallSheet";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  isStandalone: boolean;
  platform: InstallPlatform;
  canNativePrompt: boolean;
  bannerDismissed: boolean;
  installSheetOpen: boolean;
  whatsNewOpen: boolean;
  whatsNewAutoOpened: boolean;
  hasUnreadWhatsNew: boolean;
  openInstallSheet: () => void;
  closeInstallSheet: () => void;
  dismissBanner: () => void;
  triggerNativeInstall: () => Promise<void>;
  openWhatsNew: () => void;
  closeWhatsNew: () => void;
  evaluateAutoWhatsNew: () => void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

export function PwaProvider({ children }: { children: ReactNode }) {
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    typeof window !== "undefined" ? isRunningStandalone(window) : false
  );
  const [platform] = useState<InstallPlatform>(() =>
    typeof navigator !== "undefined"
      ? detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0)
      : "desktop"
  );
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(
    () => readLocalFlag(PWA_BANNER_DISMISSED_KEY) === "1"
  );
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [whatsNewAutoOpened, setWhatsNewAutoOpened] = useState(false);
  const [hasUnreadWhatsNew, setHasUnreadWhatsNew] = useState<boolean>(() => {
    const latestId = RELEASES[0]?.id ?? null;
    const storedId = readLocalFlag(WHATS_NEW_SEEN_KEY);
    return Boolean(latestId && storedId && storedId !== latestId);
  });
  const autoWhatsNewCheckedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setInstallSheetOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsStandalone(true);
        setInstallSheetOpen(false);
      }
    };
    mediaQuery?.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      mediaQuery?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  const openInstallSheet = useCallback(() => setInstallSheetOpen(true), []);
  const closeInstallSheet = useCallback(() => setInstallSheetOpen(false), []);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    writeLocalFlag(PWA_BANNER_DISMISSED_KEY, "1");
  }, []);

  const triggerNativeInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallSheetOpen(false);
      }
    } catch {
      // Ignore canceled or failed native prompts.
    } finally {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const markLatestReleaseSeen = useCallback(() => {
    const latestId = RELEASES[0]?.id;
    if (latestId) writeLocalFlag(WHATS_NEW_SEEN_KEY, latestId);
  }, []);

  const openWhatsNew = useCallback(() => {
    setWhatsNewAutoOpened(false);
    setWhatsNewOpen(true);
  }, []);

  const closeWhatsNew = useCallback(() => {
    markLatestReleaseSeen();
    setHasUnreadWhatsNew(false);
    setWhatsNewOpen(false);
    setWhatsNewAutoOpened(false);
  }, [markLatestReleaseSeen]);

  const evaluateAutoWhatsNew = useCallback(() => {
    if (autoWhatsNewCheckedRef.current) return;
    autoWhatsNewCheckedRef.current = true;

    const latestId = RELEASES[0]?.id ?? null;
    const storedId = readLocalFlag(WHATS_NEW_SEEN_KEY);
    const result = evaluateWhatsNewState(latestId, storedId);

    // Silent init on first visit; for new releases, keep the dot active until closed.
    if (!storedId && result.nextStoredId) {
      writeLocalFlag(WHATS_NEW_SEEN_KEY, result.nextStoredId);
      setHasUnreadWhatsNew(false);
      return;
    }
    if (result.shouldAutoOpen) {
      setHasUnreadWhatsNew(true);
      setWhatsNewAutoOpened(true);
      setWhatsNewOpen(true);
    }
  }, []);

  const value = useMemo<PwaContextValue>(
    () => ({
      isStandalone,
      platform,
      canNativePrompt: deferredPrompt !== null,
      bannerDismissed,
      installSheetOpen,
      whatsNewOpen,
      whatsNewAutoOpened,
      hasUnreadWhatsNew,
      openInstallSheet,
      closeInstallSheet,
      dismissBanner,
      triggerNativeInstall,
      openWhatsNew,
      closeWhatsNew,
      evaluateAutoWhatsNew,
    }),
    [
      isStandalone,
      platform,
      deferredPrompt,
      bannerDismissed,
      installSheetOpen,
      whatsNewOpen,
      whatsNewAutoOpened,
      hasUnreadWhatsNew,
      openInstallSheet,
      closeInstallSheet,
      dismissBanner,
      triggerNativeInstall,
      openWhatsNew,
      closeWhatsNew,
      evaluateAutoWhatsNew,
    ]
  );

  return (
    <PwaContext.Provider value={value}>
      {children}
      <PwaInstallSheet />
    </PwaContext.Provider>
  );
}

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    throw new Error("usePwa must be used within a PwaProvider");
  }
  return ctx;
}
