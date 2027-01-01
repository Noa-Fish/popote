const WEATHER_TIMEOUT_MS = 3500;

export async function GET(request: Request): Promise<Response> {
  const latHeader = request.headers.get("x-vercel-ip-latitude");
  const lonHeader = request.headers.get("x-vercel-ip-longitude");

  const lat = latHeader !== null ? Number.parseFloat(latHeader) : Number.NaN;
  const lon = lonHeader !== null ? Number.parseFloat(lonHeader) : Number.NaN;

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return Response.json(
      { available: false },
      { headers: { "Cache-Control": "public, max-age=300" } }
    );
  }

  const roundedLat = Math.round(lat * 10) / 10;
  const roundedLon = Math.round(lon * 10) / 10;
  const upstreamUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(roundedLat))}` +
    `&longitude=${encodeURIComponent(String(roundedLon))}` +
    `&current=temperature_2m,weather_code&timezone=auto`;

  try {
    const response = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error("[api/weather] upstream error:", response.status);
      return Response.json(
        { available: false },
        { headers: { "Cache-Control": "private, max-age=300" } }
      );
    }

    const payload = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        weather_code?: number;
      };
    };

    const rawTemp = payload.current?.temperature_2m;
    const rawCode = payload.current?.weather_code;
    if (typeof rawTemp !== "number" || !Number.isFinite(rawTemp)) {
      return Response.json(
        { available: false },
        { headers: { "Cache-Control": "private, max-age=300" } }
      );
    }

    const tempC = Math.round(rawTemp);
    const weatherCode =
      typeof rawCode === "number" && Number.isFinite(rawCode) ? rawCode : 0;
    const isRainy = weatherCode >= 51 && weatherCode <= 99;
    const mood = tempC <= 13 || isRainy ? "cold" : tempC >= 24 ? "hot" : "mild";

    return Response.json(
      {
        available: true,
        tempC,
        weatherCode,
        isRainy,
        mood,
      },
      { headers: { "Cache-Control": "private, max-age=3600" } }
    );
  } catch (error) {
    console.error("[api/weather] failed:", error);
    return Response.json(
      { available: false },
      { headers: { "Cache-Control": "private, max-age=300" } }
    );
  }
}
