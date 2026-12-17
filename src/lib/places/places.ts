import { noteTitle } from "../fs/path";
import { parseNote } from "../vault/frontmatter";
import { parseDuration } from "../vault/duration";

/**
 * Places are notes with a location. A note about a place has `type: place` and fields
 * for its category, address, location, picture and how you get there; any other note can
 * have a `location:` too, and a link like [Café Lisboa](geo:41.98,2.82) anywhere in a
 * note pins that spot on the map as well.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export const PLACE_CATEGORIES = [
  { id: "home", label: "Home", icon: "house" },
  { id: "uni", label: "Uni", icon: "graduation-cap" },
  { id: "work", label: "Work", icon: "briefcase" },
  { id: "church", label: "Church", icon: "church" },
  { id: "restaurant", label: "Restaurant", icon: "utensils" },
  { id: "cafe", label: "Café", icon: "coffee" },
  { id: "shop", label: "Shop", icon: "shopping-bag" },
  { id: "gym", label: "Sport", icon: "dumbbell" },
  { id: "park", label: "Outdoors", icon: "trees" },
  { id: "friend", label: "Friends and family", icon: "users" },
  { id: "health", label: "Health", icon: "stethoscope" },
  { id: "other", label: "Other", icon: "map-pin" },
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number]["id"];

export const TRIP_MODES = ["bus", "train", "car", "bike", "walk"] as const;
export type TripMode = (typeof TRIP_MODES)[number];

/** How you usually get somewhere from home: "bus 50m", "car 15". */
export interface Trip {
  mode: TripMode;
  minutes: number;
}

export interface Place {
  path: string;
  name: string;
  category: PlaceCategory;
  address: string;
  location: LatLng | null;
  picture: string | null;
  trip: Trip | null;
}

/** One pin on the map: a place note, a note with a location, or a geo: link in a note. */
export interface Pin {
  id: string;
  path: string;
  /** The line of a geo: link, so "Open note" lands on it. */
  line?: number;
  name: string;
  category: PlaceCategory;
  location: LatLng;
  address: string;
  picture: string | null;
  /** The first lines of the note, for the preview. */
  excerpt: string;
}

export function category(id: string): (typeof PLACE_CATEGORIES)[number] {
  return PLACE_CATEGORIES.find((c) => c.id === id) ?? PLACE_CATEGORIES.at(-1)!;
}

/**
 * Reads a location from what people paste: "41.98, 2.82", "[41.98, 2.82]", "geo:41.98,2.82",
 * a Google Maps link (…/@41.98,2.82,17z or ?q=41.98,2.82) or an OpenStreetMap link (#map=17/41.98/2.82).
 */
export function parseLatLng(text: string): LatLng | null {
  const value = text.trim();
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/, // Google Maps: /@lat,lng,zoom
    /[?&](?:q|query|destination|ll)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
    /#map=\d+(?:\.\d+)?\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/, // OpenStreetMap
    /^(?:geo:)?\[?\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*\]?$/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(value);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

/** "41.98587, 2.82516": five decimals is about a metre. */
export function formatLatLng({ lat, lng }: LatLng): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/** "bus 50m", "car 15", "walk 10 min" → { mode, minutes }. */
export function parseTrip(text: string): Trip | null {
  const match = /^\s*([a-z]+)\s*(.*)$/i.exec(text);
  if (!match) return null;
  const mode = match[1].toLowerCase() as TripMode;
  const minutes = parseDuration(match[2]);
  if (!TRIP_MODES.includes(mode) || !minutes) return null;
  return { mode, minutes };
}

export function isPlace(content: string): boolean {
  return clean(parseNote(content).fields.type ?? "") === "place";
}

export function readPlace(path: string, content: string): Place {
  const { fields } = parseNote(content);
  return {
    path,
    name: clean(fields.name ?? "") || noteTitle(path),
    category: category(clean(fields.category ?? "")).id,
    address: clean(fields.address ?? ""),
    location: parseLatLng(clean(fields.location ?? "")),
    picture: clean(fields.picture ?? "") || null,
    trip: parseTrip(clean(fields.trip ?? "")),
  };
}

/** Every place note in the vault, with or without a location yet. */
export function findPlaces(notes: { path: string; content: string }[]): Place[] {
  return notes.filter((n) => isPlace(n.content)).map((n) => readPlace(n.path, n.content));
}

const GEO_LINK = /\[([^\]]+)\]\(geo:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\)/g;

/** Every pin in the vault: notes with a location, and geo: links inside notes. */
export function findPins(notes: { path: string; content: string }[]): Pin[] {
  const pins: Pin[] = [];
  for (const note of notes) {
    const { fields, body } = parseNote(note.content);
    const location = parseLatLng(clean(fields.location ?? ""));
    if (location) {
      const place = readPlace(note.path, note.content);
      pins.push({
        id: note.path,
        path: note.path,
        name: place.name,
        category: place.category,
        location,
        address: place.address,
        picture: place.picture ?? (clean(fields.banner ?? "") || null),
        excerpt: excerpt(body),
      });
    }
    note.content.split("\n").forEach((text, line) => {
      for (const match of text.matchAll(GEO_LINK)) {
        const spot = { lat: Number(match[2]), lng: Number(match[3]) };
        if (Math.abs(spot.lat) > 90 || Math.abs(spot.lng) > 180) continue;
        pins.push({
          id: `${note.path}#${line}:${match.index}`,
          path: note.path,
          line,
          name: match[1],
          category: "other",
          location: spot,
          address: "",
          picture: null,
          excerpt: excerpt(text.replace(GEO_LINK, "$1")),
        });
      }
    });
  }
  return pins;
}

/** The first plain words of a note: no headings markup, links or pictures. */
export function excerpt(body: string, length = 220): string {
  const text = body
    .split("\n")
    .filter((line) => !/^\s*(!\[|```|---)/.test(line))
    .join(" ")
    .replace(/!\[[^\]]*\]\([^)]*\)|!\[\[[^\]]*\]\]/g, "")
    .replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, target, label) => label || target)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;
}

/** Straight-line distance in kilometres. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The other pins within `km` of this one, closest first. */
export function nearby(pin: Pin, pins: Pin[], km = 1.5): { pin: Pin; km: number }[] {
  return pins
    .filter((p) => p.id !== pin.id)
    .map((p) => ({ pin: p, km: distanceKm(pin.location, p.location) }))
    .filter((p) => p.km <= km)
    .sort((a, b) => a.km - b.km);
}

/** "350 m" or "1.2 km". */
export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round((km * 1000) / 10) * 10} m` : `${km.toFixed(1)} km`;
}

/** Directions in Google Maps, from wherever you are: a plain link, no Google account or key. */
export function directionsUrl({ lat, lng }: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function openStreetMapUrl({ lat, lng }: LatLng): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
}

/** A new place note. What you write under the fields shows in the map's preview. */
export function placeTemplate(place: {
  name: string;
  category?: string;
  address?: string;
  location?: LatLng | null;
}): string {
  const fields = [
    "type: place",
    `category: ${place.category ?? "other"}`,
    `address: ${place.address ?? ""}`.trimEnd(),
    `location: ${place.location ? formatLatLng(place.location) : ""}`.trimEnd(),
    "picture:",
    "trip:",
  ];
  return `---\n${fields.join("\n")}\n---\n`;
}

/** A new place note: its path in Places/ and its text. The real name stays in the note. */
export function newPlace(place: {
  name: string;
  category?: string;
  address?: string;
  location?: LatLng | null;
}): { path: string; content: string } {
  const name = place.name.trim();
  const file = placeFileName(name);
  const content = placeTemplate(place);
  return {
    path: `Places/${file}.md`,
    content:
      file === name ? content : content.replace("type: place\n", `type: place\nname: ${name}\n`),
  };
}

/** Where a place's pictures are kept, one folder per place. */
export function pictureFolder(path: string): string {
  return `Attachments/Places/${noteTitle(path)}`;
}

/** A name that works as a file name on every system. */
export function placeFileName(name: string): string {
  return (
    name
      .replace(/[\\/:*?"<>|#^[\]]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "New place"
  );
}

function clean(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}
