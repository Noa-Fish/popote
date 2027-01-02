import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  preloadImageUrls,
  resetPreloadedImagesForTest,
  shouldPreloadImages,
} from "../domain/services/imagePreloader";

const CREATED_IMAGES: MockImage[] = [];

class MockImage {
  srcValue = "";
  decoding = "";
  crossOrigin: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    CREATED_IMAGES.push(this);
  }

  get src() {
    return this.srcValue;
  }

  set src(val: string) {
    this.srcValue = val;
  }
}

describe("imagePreloader", () => {
  const originalImage = globalThis.Image;

  beforeEach(() => {
    vi.useFakeTimers();
    CREATED_IMAGES.length = 0;
    resetPreloadedImagesForTest();
    globalThis.Image = MockImage as unknown as typeof Image;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.Image = originalImage;
    Object.defineProperty(navigator, "connection", { value: undefined, configurable: true });
  });

  it("respects offline and saveData flags", () => {
    expect(shouldPreloadImages(false)).toBe(false);
    expect(shouldPreloadImages(true)).toBe(true);

    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
      configurable: true,
    });
    expect(shouldPreloadImages(true)).toBe(false);
  });

  it("deduplicates URLs, keeps no-cors mode for Workbox cache compatibility, and respects concurrency", async () => {
    const media1 =
      "https://nnuinqwpztoarstpwltk.supabase.co/storage/v1/object/public/popote-media/recipes/a.webp";
    const media2 =
      "https://nnuinqwpztoarstpwltk.supabase.co/storage/v1/object/public/popote-media/recipes/b.webp";
    const ext = "https://cdn.example.com/c.webp";

    preloadImageUrls([media1, media1, media2, ext], { concurrency: 2, delayMs: 150 });
    expect(CREATED_IMAGES).toHaveLength(0);

    vi.advanceTimersByTime(150);
    expect(CREATED_IMAGES).toHaveLength(2);
    expect(CREATED_IMAGES[0].crossOrigin).toBeNull();
    expect(CREATED_IMAGES[0].decoding).toBe("async");
    expect(CREATED_IMAGES[1].crossOrigin).toBeNull();

    CREATED_IMAGES[0].onload?.();
    await Promise.resolve();
    expect(CREATED_IMAGES).toHaveLength(3);
    expect(CREATED_IMAGES[2].src).toBe(ext);
    expect(CREATED_IMAGES[2].crossOrigin).toBeNull();

    // Subsequent call skips already-preloaded URLs
    preloadImageUrls([media1, media2, ext], { concurrency: 2, delayMs: 0 });
    expect(CREATED_IMAGES).toHaveLength(3);
  });

  it("cancels scheduled preloads before delay expires", () => {
    const cancel = preloadImageUrls(["https://cdn.example.com/x.webp"], { delayMs: 150 });
    cancel();
    vi.advanceTimersByTime(200);
    expect(CREATED_IMAGES).toHaveLength(0);
  });
});
