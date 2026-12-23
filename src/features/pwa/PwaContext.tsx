import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { RELEASES } from "../../data/whatsNew";
import {
  detectDeviceKind,
  detectInstallPlatform,
  evaluateWhatsNewState,
  isRunningStandalone,
  PWA_BANNER_DISMISSED_KEY,
  readLocalFlag,
  WHATS_NEW_SEEN_KEY,
  writeLocalFlag,
  type DeviceKind,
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
  deviceKind: DeviceKind;
  canNativePrompt: boolean;
  bannerDismissed: boolean;
  installSheetOpen: boolean;
  whatsNewOpen: boolean;
  hasUnreadWhatsNew: boolean;
  openInstallSheet: () => void;
  closeInstallSheet: () => void;
  dismissBanner: () => void;
  triggerNativeInstall: () => Promise<void>;
  openWhatsNew: () => void;
  closeWhatsNew: () => void;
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
  const [deviceKind] = useState<DeviceKind>(() =>
    typeof navigator !== "undefined"
      ? detectDeviceKind(navigator.userAgent, navigator.maxTouchPoints ?? 0)
      : "desktop"
  );
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(
    () => readLocalFlag(PWA_BANNER_DISMISSED_KEY) === "1"
  );
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [hasUnreadWhatsNew, setHasUnreadWhatsNew] = useState<boolean>(() => {
    const latestId = RELEASES[0]?.id ?? null;
    const storedId = readLocalFlag(WHATS_NEW_SEEN_KEY);
    return evaluateWhatsNewState(latestId, storedId).shouldAutoOpen;
  });

  // Silent init on first visit so new users start without an unread dot (Choix B: no auto popup).
  useEffect(() => {
    const latestId = RELEASES[0]?.id ?? null;
    const storedId = readLocalFlag(WHATS_NEW_SEEN_KEY);
    if (!storedId && latestId) {
      writeLocalFlag(WHATS_NEW_SEEN_KEY, latestId);
      setHasUnreadWhatsNew(false);
    }
  }, []);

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

  const openWhatsNew = useCallback(() => {
    setWhatsNewOpen(true);
  }, []);

  const closeWhatsNew = useCallback(() => {
    const latestId = RELEASES[0]?.id;
    if (latestId) writeLocalFlag(WHATS_NEW_SEEN_KEY, latestId);
    setHasUnreadWhatsNew(false);
    setWhatsNewOpen(false);
  }, []);

  const value = useMemo<PwaContextValue>(
    () => ({
      isStandalone,
      platform,
      deviceKind,
      canNativePrompt: deferredPrompt !== null,
      bannerDismissed,
      installSheetOpen,
      whatsNewOpen,
      hasUnreadWhatsNew,
      openInstallSheet,
      closeInstallSheet,
      dismissBanner,
      triggerNativeInstall,
      openWhatsNew,
      closeWhatsNew,
    }),
    [
      isStandalone,
      platform,
      deviceKind,
      deferredPrompt,
      bannerDismissed,
      installSheetOpen,
      whatsNewOpen,
      hasUnreadWhatsNew,
      openInstallSheet,
      closeInstallSheet,
      dismissBanner,
      triggerNativeInstall,
      openWhatsNew,
      closeWhatsNew,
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
