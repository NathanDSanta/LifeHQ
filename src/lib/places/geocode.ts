import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";
import type { LatLng } from "./places";

/**
 * Address search through OpenStreetMap's Nominatim. Its rules: one request a second for
 * the whole app, the app names itself, results are cached, no search-as-you-type, and
 * OpenStreetMap is credited next to the results. The desktop app keeps them in Rust
 * (lifehq_core::geocode); the browser preview asks directly, at the same pace.
 */
export interface Hit {
  name: string;
  address: string;
  lat: number;
  lng: number;
  kind: string;
}

export const SEARCH_CREDIT = "Search by Nominatim · © OpenStreetMap contributors";

const language = () => [...(navigator.languages ?? []), "en"].join(",");

export async function searchAddress(query: string): Promise<Hit[]> {
  if (!query.trim()) return [];
  if (isTauri()) return invoke<Hit[]>("geocode_search", { query, language: language() });
  const raw = await browserGet("search", { q: query, format: "jsonv2", limit: "5" });
  return (raw as Raw[]).map(toHit).filter((h): h is Hit => !!h);
}

/** The address at a spot, e.g. for a new place made by right-clicking the map. */
export async function addressAt({ lat, lng }: LatLng): Promise<Hit | null> {
  if (isTauri()) return invoke<Hit | null>("geocode_reverse", { lat, lng, language: language() });
  const raw = await browserGet("reverse", {
    lat: String(lat),
    lon: String(lng),
    format: "jsonv2",
    zoom: "18",
  });
  return toHit(raw as Raw);
}

interface Raw {
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
}

function toHit(raw: Raw): Hit | null {
  const lat = Number(raw.lat);
  const lng = Number(raw.lon);
  if (!raw.display_name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const name = raw.name || raw.display_name.split(",")[0].trim();
  return { name, address: raw.display_name, lat, lng, kind: raw.type ?? "" };
}

const cache = new Map<string, unknown>();
let last = 0;

async function browserGet(kind: string, params: Record<string, string>): Promise<unknown> {
  const url = `https://nominatim.openstreetmap.org/${kind}?${new URLSearchParams(params)}`;
  if (cache.has(url)) return cache.get(url);
  const wait = last + 1100 - Date.now();
  last = Date.now() + Math.max(0, wait);
  if (wait > 0) await new Promise((done) => setTimeout(done, wait));
  const response = await fetch(url, { headers: { "Accept-Language": language() } });
  if (!response.ok) throw new Error(`the address search answered ${response.status}`);
  const value = await response.json();
  cache.set(url, value);
  return value;
}
