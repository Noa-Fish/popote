export type InstallPlatform = "ios" | "android" | "desktop";
export type DeviceKind = "mobile" | "tablet" | "desktop";

export const PWA_BANNER_DISMISSED_KEY = "popote_pwa_banner_dismissed";
export const WHATS_NEW_SEEN_KEY = "popote_whats_new_seen_id";

export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (/iPad|iPhone|iPod/i.test(userAgent)) return "ios";
  // iPadOS 13+ reports a desktop Macintosh UA while exposing multi-touch hardware.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "desktop";
}

export function detectDeviceKind(userAgent: string, maxTouchPoints = 0): DeviceKind {
  if (/iPad/i.test(userAgent)) return "tablet";
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "tablet";
  if (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent)) return "tablet";
  if (/iPhone|iPod|Android.*Mobile|Mobile/i.test(userAgent)) return "mobile";
  return "desktop";
}

export function isRunningStandalone(win?: Window): boolean {
  if (!win) return false;
  const mediaMatches =
    typeof win.matchMedia === "function" &&
    win.matchMedia("(display-mode: standalone)").matches === true;
  const iosStandalone =
    (win.navigator as (Navigator & { standalone?: boolean }) | undefined)?.standalone === true;
  return mediaMatches || iosStandalone;
}

export interface WhatsNewEvaluation {
  shouldAutoOpen: boolean;
  nextStoredId: string | null;
}

export function evaluateWhatsNewState(
  latestReleaseId: string | null,
  storedReleaseId: string | null
): WhatsNewEvaluation {
  if (!latestReleaseId) {
    return { shouldAutoOpen: false, nextStoredId: storedReleaseId };
  }
  // Silent init on first visit so we never stack a modal on top of the PWA install banner.
  if (!storedReleaseId) {
    return { shouldAutoOpen: false, nextStoredId: latestReleaseId };
  }
  if (storedReleaseId !== latestReleaseId) {
    return { shouldAutoOpen: true, nextStoredId: latestReleaseId };
  }
  return { shouldAutoOpen: false, nextStoredId: latestReleaseId };
}

export function readLocalFlag(key: string): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalFlag(key: string, value: string): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}
