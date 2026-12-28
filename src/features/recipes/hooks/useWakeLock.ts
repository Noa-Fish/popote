import { useCallback, useEffect, useRef, useState } from "react";

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: "release", listener: () => void) => void;
  removeEventListener?: (type: "release", listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
}

export function useWakeLock() {
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const wantedRef = useRef(false);
  const manualReleaseRef = useRef(false);

  const supported =
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    Boolean((navigator as unknown as NavigatorWithWakeLock).wakeLock);

  const handleSentinelRelease = useCallback(() => {
    sentinelRef.current = null;
    if (manualReleaseRef.current) {
      manualReleaseRef.current = false;
      return;
    }
    if (document.visibilityState === "visible") {
      wantedRef.current = false;
      setEnabled(false);
    }
  }, []);

  const acquire = useCallback(async (): Promise<boolean> => {
    if (!supported) {
      setError("Non disponible sur ce navigateur.");
      return false;
    }
    if (sentinelRef.current && !sentinelRef.current.released) {
      setError(null);
      return true;
    }
    try {
      const nav = navigator as unknown as NavigatorWithWakeLock;
      if (!nav.wakeLock) {
        setError("Non disponible sur ce navigateur.");
        return false;
      }
      const sentinel = await nav.wakeLock.request("screen");
      sentinel.addEventListener?.("release", handleSentinelRelease);
      sentinelRef.current = sentinel;
      setError(null);
      return true;
    } catch {
      setError("Impossible d'empêcher la veille (économie d'énergie ou restriction navigateur).");
      return false;
    }
  }, [supported, handleSentinelRelease]);

  const release = useCallback(async () => {
    const current = sentinelRef.current;
    if (!current) return;
    manualReleaseRef.current = true;
    current.removeEventListener?.("release", handleSentinelRelease);
    sentinelRef.current = null;
    await current.release().catch(() => {});
  }, [handleSentinelRelease]);

  const setWakeLockEnabled = useCallback(
    async (next: boolean) => {
      wantedRef.current = next;
      if (next) {
        const ok = await acquire();
        setEnabled(ok);
        if (!ok) {
          wantedRef.current = false;
        }
      } else {
        setError(null);
        setEnabled(false);
        await release();
      }
    },
    [acquire, release]
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && wantedRef.current) {
        void acquire().then((ok) => {
          if (!ok) {
            wantedRef.current = false;
            setEnabled(false);
          }
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [acquire]);

  useEffect(() => {
    return () => {
      wantedRef.current = false;
      void release();
    };
  }, [release]);

  return {
    supported,
    enabled,
    error,
    setWakeLockEnabled,
  };
}
