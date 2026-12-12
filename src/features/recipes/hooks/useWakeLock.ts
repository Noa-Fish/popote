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

export function useWakeLock() {
  const [enabled, setEnabled] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  const supported =
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    Boolean((navigator as unknown as NavigatorWithWakeLock).wakeLock);

  const acquire = useCallback(async () => {
    if (!supported) return;
    try {
      const nav = navigator as unknown as NavigatorWithWakeLock;
      if (nav.wakeLock) {
        sentinelRef.current = await nav.wakeLock.request("screen");
      }
    } catch {
      // Ignore browser permission/visibility rejections
    }
  }, [supported]);

  const release = useCallback(async () => {
    if (sentinelRef.current) {
      await sentinelRef.current.release().catch(() => {});
      sentinelRef.current = null;
    }
  }, []);

  const setWakeLockEnabled = useCallback(
    async (next: boolean) => {
      setEnabled(next);
      if (next) {
        await acquire();
      } else {
        await release();
      }
    },
    [acquire, release]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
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
      void release();
    };
  }, [release]);

  return {
    supported,
    enabled,
    setWakeLockEnabled,
  };
}
