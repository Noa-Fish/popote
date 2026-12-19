import { useCallback, useEffect, useRef, useState } from "react";

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
}

function getWakeLock() {
  if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return null;
  return (navigator as unknown as NavigatorWithWakeLock).wakeLock ?? null;
}

export function useWakeLock() {
  const [enabled, setEnabled] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const wantedRef = useRef(false);

  const supported = Boolean(getWakeLock());

  const acquire = useCallback(async () => {
    const wakeLock = getWakeLock();
    if (!wakeLock) return;
    if (sentinelRef.current && !sentinelRef.current.released) return;
    try {
      const sentinel = await wakeLock.request("screen");
      if (!wantedRef.current) {
        void sentinel.release().catch(() => {});
        return;
      }
      sentinelRef.current = sentinel;
    } catch {
      wantedRef.current = false;
      setEnabled(false);
    }
  }, []);

  const release = useCallback(async () => {
    const sentinel = sentinelRef.current;
    sentinelRef.current = null;
    if (sentinel) {
      await sentinel.release().catch(() => {});
    }
  }, []);

  const setWakeLockEnabled = useCallback(
    async (next: boolean) => {
      wantedRef.current = next;
      setEnabled(next);
      await (next ? acquire() : release());
    },
    [acquire, release]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && wantedRef.current) {
        void acquire();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, acquire]);

  useEffect(() => {
    return () => {
      wantedRef.current = false;
      void release();
    };
  }, [release]);

  return {
    supported,
    enabled,
    setWakeLockEnabled,
  };
}
