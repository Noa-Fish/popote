import { isPopoteMediaUrl } from "./recipeMedia";

const preloadedUrls = new Set<string>();

interface ConnectionInfoLike {
  saveData?: boolean;
}

export function shouldPreloadImages(isOnline: boolean): boolean {
  if (!isOnline) return false;
  if (typeof window === "undefined" || typeof Image === "undefined") return false;
  const conn = (navigator as { connection?: ConnectionInfoLike }).connection;
  if (conn?.saveData === true) return false;
  return true;
}

export interface PreloadImagesOptions {
  concurrency?: number;
  delayMs?: number;
  isOnline?: boolean;
}

export function preloadImageUrls(
  urls: readonly string[],
  options: PreloadImagesOptions = {}
): () => void {
  const { concurrency = 4, delayMs = 150, isOnline = true } = options;
  if (!shouldPreloadImages(isOnline)) {
    return () => {};
  }

  const queue: string[] = [];
  const seenInBatch = new Set<string>();
  for (const raw of urls) {
    const url = raw.trim();
    if (!url || seenInBatch.has(url) || preloadedUrls.has(url)) continue;
    seenInBatch.add(url);
    queue.push(url);
  }

  if (queue.length === 0) {
    return () => {};
  }

  let cancelled = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let cursor = 0;

  const loadOne = (url: string): Promise<void> =>
    new Promise((resolve) => {
      preloadedUrls.add(url);
      const img = new Image();
      img.decoding = "async";
      if (isPopoteMediaUrl(url)) {
        img.crossOrigin = "anonymous";
      }
      const done = () => {
        img.onload = null;
        img.onerror = null;
        resolve();
      };
      img.onload = done;
      img.onerror = done;
      img.src = url;
    });

  const start = () => {
    if (cancelled) return;
    const workerCount = Math.max(1, Math.min(concurrency, queue.length));
    const runWorker = async () => {
      while (!cancelled && cursor < queue.length) {
        const nextUrl = queue[cursor++];
        await loadOne(nextUrl);
      }
    };
    for (let i = 0; i < workerCount; i += 1) {
      void runWorker();
    }
  };

  if (delayMs > 0) {
    timerId = setTimeout(start, delayMs);
  } else {
    start();
  }

  return () => {
    cancelled = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
}

export function resetPreloadedImagesForTest(): void {
  preloadedUrls.clear();
}
