export type WeatherMood = "cold" | "mild" | "hot";

export interface WeatherSnapshot {
  available: boolean;
  tempC: number | null;
  isRainy: boolean;
  mood: WeatherMood;
  fetchedAt: number;
}

const WEATHER_CACHE_KEY = "popote_weather_v1";
const WEATHER_TTL_MS = 3 * 60 * 60 * 1000;

function isValidMood(value: unknown): value is WeatherMood {
  return value === "cold" || value === "mild" || value === "hot";
}

function parseSnapshot(raw: unknown, fallbackFetchedAt: number): WeatherSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<WeatherSnapshot>;
  if (candidate.available !== true) return null;
  if (typeof candidate.tempC !== "number" || !Number.isFinite(candidate.tempC)) return null;
  if (!isValidMood(candidate.mood)) return null;
  return {
    available: true,
    tempC: Math.round(candidate.tempC),
    isRainy: candidate.isRainy === true,
    mood: candidate.mood,
    fetchedAt:
      typeof candidate.fetchedAt === "number" && Number.isFinite(candidate.fetchedAt)
        ? candidate.fetchedAt
        : fallbackFetchedAt,
  };
}

function writeCachedWeather(snapshot: WeatherSnapshot): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

export function readCachedWeather(now: number = Date.now()): WeatherSnapshot | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = parseSnapshot(JSON.parse(raw), 0);
    if (!parsed) return null;
    if (now - parsed.fetchedAt > WEATHER_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readAnyCachedWeather(): WeatherSnapshot | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    return parseSnapshot(JSON.parse(raw), 0);
  } catch {
    return null;
  }
}

export async function fetchLocalWeather(
  isOnline: boolean,
  now: number = Date.now()
): Promise<WeatherSnapshot | null> {
  const fresh = readCachedWeather(now);
  if (fresh) return fresh;
  if (!isOnline) {
    return readAnyCachedWeather();
  }
  if (typeof fetch !== "function") {
    return readAnyCachedWeather();
  }

  try {
    const response = await fetch("/api/weather", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return readAnyCachedWeather();
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return readAnyCachedWeather();
    }
    const parsed = parseSnapshot(await response.json(), now);
    if (!parsed) {
      return null;
    }
    writeCachedWeather(parsed);
    return parsed;
  } catch {
    return readAnyCachedWeather();
  }
}
