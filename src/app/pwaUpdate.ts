export type PwaUpdateCheckResult = "updating" | "up-to-date" | "offline" | "unsupported";

export interface SwRegistrationLike {
  installing: unknown | null;
  waiting: unknown | null;
  update: () => Promise<unknown>;
}

export interface PwaUpdaterDeps {
  hasController: boolean;
  isOnline: () => boolean;
  getVisibilityState: () => string;
  now?: () => number;
  reload: () => void;
  throttleMs?: number;
}

export interface PwaUpdater {
  setRegistration: (registration: SwRegistrationLike | null) => void;
  checkForUpdate: (force?: boolean) => Promise<PwaUpdateCheckResult>;
  handleVisibilityChange: () => void;
  handleOnline: () => void;
  handleControllerChange: () => void;
}

const DEFAULT_THROTTLE_MS = 60_000;

export function createPwaUpdater(deps: PwaUpdaterDeps): PwaUpdater {
  let registration: SwRegistrationLike | null = null;
  let lastCheckAt = -Infinity;
  let hadController = deps.hasController;
  let isReloading = false;
  const now = deps.now ?? (() => Date.now());
  const throttleMs = deps.throttleMs ?? DEFAULT_THROTTLE_MS;

  async function checkForUpdate(force = false): Promise<PwaUpdateCheckResult> {
    if (!deps.isOnline()) return "offline";
    if (!registration) return "unsupported";

    const currentTime = now();
    if (!force && currentTime - lastCheckAt < throttleMs) {
      return "up-to-date";
    }
    lastCheckAt = currentTime;

    try {
      await registration.update();
      return registration.installing || registration.waiting ? "updating" : "up-to-date";
    } catch {
      return deps.isOnline() ? "up-to-date" : "offline";
    }
  }

  return {
    setRegistration(next) {
      registration = next;
    },
    checkForUpdate,
    handleVisibilityChange() {
      if (deps.getVisibilityState() === "visible") {
        void checkForUpdate(false);
      }
    },
    handleOnline() {
      void checkForUpdate(false);
    },
    handleControllerChange() {
      // Skip reloading on the very first SW activation when no previous SW controlled the page.
      if (!hadController) {
        hadController = true;
        return;
      }
      if (isReloading) return;
      isReloading = true;
      deps.reload();
    },
  };
}

export type RegisterSwFn = (options?: {
  immediate?: boolean;
  onRegisteredSW?: (swUrl: string, registration: ServiceWorkerRegistration | undefined) => void;
}) => unknown;

let singletonUpdater: PwaUpdater | null = null;
let initialized = false;

export function initPwaAutoUpdate(registerFn: RegisterSwFn): void {
  if (initialized) return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  initialized = true;

  const updater = createPwaUpdater({
    hasController: Boolean(navigator.serviceWorker.controller),
    isOnline: () => navigator.onLine,
    getVisibilityState: () => document.visibilityState,
    reload: () => window.location.reload(),
  });
  singletonUpdater = updater;

  document.addEventListener("visibilitychange", updater.handleVisibilityChange);
  window.addEventListener("online", updater.handleOnline);
  navigator.serviceWorker.addEventListener("controllerchange", updater.handleControllerChange);

  try {
    registerFn({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        updater.setRegistration(registration ?? null);
      },
    });
  } catch {
    // Ignore registration failures (e.g. unsupported browser or blocked SW).
  }
}

export async function checkForAppUpdate(): Promise<PwaUpdateCheckResult> {
  if (!singletonUpdater) {
    return typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "unsupported";
  }
  return singletonUpdater.checkForUpdate(true);
}
