/**
 * Weather for the room's window, from Open-Meteo (free, no account or key).
 * Only the place you chose is sent; results are kept for 15 minutes.
 */
export interface Place {
  name: string;
  lat: number;
  lon: number;
}

export type Sky = "clear" | "partly" | "cloudy" | "fog" | "rain" | "snow" | "storm";

export interface Weather {
  sky: Sky;
  /** Degrees Celsius. */
  temperature: number;
}

const FORECAST = "https://api.open-meteo.com/v1/forecast";
const GEOCODE = "https://geocoding-api.open-meteo.com/v1/search";
const KEEP_MS = 15 * 60 * 1000;

let cached: { key: string; at: number; weather: Weather } | null = null;

/** Current weather at a place, or null when offline. */
export async function fetchWeather(place: Place, now = Date.now()): Promise<Weather | null> {
  const key = `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`;
  if (cached && cached.key === key && now - cached.at < KEEP_MS) return cached.weather;
  const url = `${FORECAST}?latitude=${place.lat}&longitude=${place.lon}&current=weather_code,temperature_2m`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const weather = {
      sky: skyFromCode(Number(data.current?.weather_code)),
      temperature: Number(data.current?.temperature_2m ?? 0),
    };
    cached = { key, at: now, weather };
    return weather;
  } catch {
    return null;
  }
}

/** Finds places by name, e.g. "Barcelona", for the location search. */
export async function searchPlaces(name: string): Promise<Place[]> {
  if (name.trim().length < 2) return [];
  try {
    const res = await fetch(`${GEOCODE}?name=${encodeURIComponent(name.trim())}&count=5`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? []).map((r: Record<string, unknown>) => ({
      name: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
      lat: Number(r.latitude),
      lon: Number(r.longitude),
    }));
  } catch {
    return [];
  }
}

/** Asks the system for your position (the OS may ask you first). */
export function locateMe(): Promise<Place | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          name: "My location",
          lat: round(p.coords.latitude),
          lon: round(p.coords.longitude),
        }),
      () => resolve(null),
      { timeout: 10000, maximumAge: 3600000 },
    );
  });
}

/** Rounds to about 1 km, which is plenty for weather and keeps you private. */
const round = (v: number) => Math.round(v * 100) / 100;

/** WMO weather codes (as used by Open-Meteo) grouped into what the window shows. */
export function skyFromCode(code: number): Sky {
  if (code <= 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  if (code >= 51) return "rain";
  return "cloudy";
}

export function normalizePlace(raw: unknown): Place | null {
  const p = raw as Place | null;
  if (!p || typeof p !== "object") return null;
  const ok = Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90;
  return ok ? { name: String(p.name ?? ""), lat: p.lat, lon: p.lon } : null;
}
