import type { Sky } from "./weather";

/**
 * How the light looks at a given moment: where the sun is, the sky colours for
 * the window, and how bright and warm the room's light should be.
 */
export interface Daylight {
  /** Sun height above the horizon, radians (negative at night). */
  elevation: number;
  /** 0 at night, 1 in full day. */
  day: number;
  skyTop: string;
  skyBottom: string;
  /** Colour and strength of the light coming in through the window. */
  sun: string;
  sunIntensity: number;
  /** Strength of the overall room light, 0..1. */
  ambient: number;
  sky: Sky;
}

const RAD = Math.PI / 180;

/** Sun elevation for a time and place (good to a degree or two, plenty for a room). */
export function sunElevation(date: Date, lat: number, lon: number): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - start) / 86400000;
  const declination = -23.44 * RAD * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60;
  const solarTime = utcHours + lon / 15;
  const hourAngle = (solarTime - 12) * 15 * RAD;
  const phi = lat * RAD;
  return Math.asin(
    Math.sin(phi) * Math.sin(declination) +
      Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle),
  );
}

/**
 * Without a place we guess: the time zone gives a rough longitude (15° per hour),
 * and a mid-northern latitude keeps short winter days and long summer ones.
 */
export function guessElevation(date: Date): number {
  const lon = -date.getTimezoneOffset() / 4;
  return sunElevation(date, 45, lon);
}

const SKIES = {
  day: ["#4a90d9", "#a9d4f5"],
  golden: ["#6d7fc2", "#ffb37a"],
  dusk: ["#2b2f6b", "#d9708a"],
  night: ["#070a1f", "#1b2350"],
};

const GREY: Partial<Record<Sky, number>> = {
  partly: 0.15,
  cloudy: 0.55,
  fog: 0.7,
  rain: 0.6,
  snow: 0.5,
  storm: 0.75,
};

export function daylight(elevation: number, sky: Sky = "clear"): Daylight {
  const deg = elevation / RAD;
  const day = clamp01((deg + 6) / 16); // dark below -6°, full day above 10°
  const golden = clamp01(1 - Math.abs(deg - 3) / 9);
  const [dayTop, dayBottom] = SKIES.day;
  let top = mix(SKIES.night[0], dayTop, day);
  let bottom = mix(SKIES.night[1], dayBottom, day);
  top = mix(top, SKIES.golden[0], golden * 0.5);
  bottom = mix(bottom, deg < 0 ? SKIES.dusk[1] : SKIES.golden[1], golden * 0.8);
  const grey = GREY[sky] ?? 0;
  const greyTone = mix("#3a3f4c", "#a9adb5", day);
  top = mix(top, greyTone, grey);
  bottom = mix(bottom, greyTone, grey);
  const sun = mix("#9fb4ff", mix("#fff4e0", "#ffb070", golden), day);
  return {
    elevation,
    day,
    skyTop: top,
    skyBottom: bottom,
    sun,
    sunIntensity: (0.15 + day * 1.6) * (1 - grey * 0.6),
    ambient: 0.35 + day * 0.65 * (1 - grey * 0.35),
    sky,
  };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Blends two hex colours. */
export function mix(a: string, b: string, t: number): string {
  const pa = parse(a);
  const pb = parse(b);
  const k = clamp01(t);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

function parse(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
