import { describe, expect, it } from "vitest";
import {
  detectDeviceKind,
  detectInstallPlatform,
  evaluateWhatsNewState,
  isRunningStandalone,
} from "../domain/services/pwaService";

describe("pwaService", () => {
  describe("detectInstallPlatform", () => {
    it("detects iPhone and iPad user agents as ios", () => {
      expect(
        detectInstallPlatform(
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15"
        )
      ).toBe("ios");
      expect(
        detectInstallPlatform(
          "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
        )
      ).toBe("ios");
    });

    it("detects iPadOS desktop UA with multi-touch as ios", () => {
      expect(
        detectInstallPlatform(
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
          5
        )
      ).toBe("ios");
    });

    it("detects Android user agents", () => {
      expect(
        detectInstallPlatform(
          "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile"
        )
      ).toBe("android");
    });

    it("detects desktop macOS and Windows user agents as desktop", () => {
      expect(
        detectInstallPlatform(
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          0
        )
      ).toBe("desktop");
      expect(
        detectInstallPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0", 0)
      ).toBe("desktop");
    });
  });

  describe("detectDeviceKind", () => {
    it("distinguishes mobile, tablet, and desktop user agents", () => {
      expect(
        detectDeviceKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)", 5)
      ).toBe("mobile");
      expect(
        detectDeviceKind("Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile", 5)
      ).toBe("mobile");
      expect(
        detectDeviceKind("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", 5)
      ).toBe("tablet");
      expect(
        detectDeviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)
      ).toBe("tablet");
      expect(
        detectDeviceKind("Mozilla/5.0 (Linux; Android 14; SM-X710)", 5)
      ).toBe("tablet");
      expect(
        detectDeviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)
      ).toBe("desktop");
    });
  });

  describe("isRunningStandalone", () => {
    it("returns false when window is undefined", () => {
      expect(isRunningStandalone(undefined)).toBe(false);
    });

    it("returns true when display-mode standalone media query matches", () => {
      const win = {
        matchMedia: (query: string) => ({ matches: query === "(display-mode: standalone)" }),
        navigator: {},
      } as unknown as Window;
      expect(isRunningStandalone(win)).toBe(true);
    });

    it("returns true when iOS navigator.standalone is true", () => {
      const win = {
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: true },
      } as unknown as Window;
      expect(isRunningStandalone(win)).toBe(true);
    });

    it("returns false in standard browser mode", () => {
      const win = {
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: false },
      } as unknown as Window;
      expect(isRunningStandalone(win)).toBe(false);
    });
  });

  describe("evaluateWhatsNewState", () => {
    it("does nothing when there are no releases", () => {
      expect(evaluateWhatsNewState(null, "v1")).toEqual({
        shouldAutoOpen: false,
        nextStoredId: "v1",
      });
    });

    it("initializes silently on first visit without auto-opening", () => {
      expect(evaluateWhatsNewState("v2", null)).toEqual({
        shouldAutoOpen: false,
        nextStoredId: "v2",
      });
    });

    it("does not open when stored release matches latest", () => {
      expect(evaluateWhatsNewState("v2", "v2")).toEqual({
        shouldAutoOpen: false,
        nextStoredId: "v2",
      });
    });

    it("auto-opens when a newer release arrives for a returning user", () => {
      expect(evaluateWhatsNewState("v2", "v1")).toEqual({
        shouldAutoOpen: true,
        nextStoredId: "v2",
      });
    });
  });
});
