import { describe, expect, it } from "vitest";
import { daylight, guessElevation, mix, sunElevation } from "./daylight";
import { normalizePlace, skyFromCode } from "./weather";

const DEG = Math.PI / 180;
const LISBON = { lat: 38.7, lon: -9.1 };

describe("daylight", () => {
  it("puts the sun high at summer noon and below the horizon at midnight", () => {
    const noon = sunElevation(new Date("2026-06-21T13:30:00Z"), LISBON.lat, LISBON.lon);
    const midnight = sunElevation(new Date("2026-06-21T01:00:00Z"), LISBON.lat, LISBON.lon);
    expect(noon / DEG).toBeGreaterThan(65);
    expect(midnight / DEG).toBeLessThan(-10);
  });

  it("has shorter days in winter", () => {
    const winter = sunElevation(new Date("2026-12-21T18:00:00Z"), LISBON.lat, LISBON.lon);
    const summer = sunElevation(new Date("2026-06-21T18:00:00Z"), LISBON.lat, LISBON.lon);
    expect(winter).toBeLessThan(0);
    expect(summer).toBeGreaterThan(0);
  });

  it("guesses a finite elevation without a place", () => {
    expect(Number.isFinite(guessElevation(new Date()))).toBe(true);
  });

  it("is dark at night and bright by day", () => {
    const night = daylight(-30 * DEG);
    const day = daylight(40 * DEG);
    expect(night.day).toBe(0);
    expect(day.day).toBe(1);
    expect(day.ambient).toBeGreaterThan(night.ambient);
    expect(day.sunIntensity).toBeGreaterThan(night.sunIntensity);
  });

  it("dims the light when it rains", () => {
    expect(daylight(40 * DEG, "rain").sunIntensity).toBeLessThan(daylight(40 * DEG).sunIntensity);
  });

  it("blends colours", () => {
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});

describe("weather", () => {
  it("groups weather codes into skies", () => {
    expect(skyFromCode(0)).toBe("clear");
    expect(skyFromCode(2)).toBe("partly");
    expect(skyFromCode(45)).toBe("fog");
    expect(skyFromCode(61)).toBe("rain");
    expect(skyFromCode(73)).toBe("snow");
    expect(skyFromCode(95)).toBe("storm");
  });

  it("keeps a valid place and drops a broken one", () => {
    expect(normalizePlace({ name: "Lisbon", lat: 38.7, lon: -9.1 })).toEqual({
      name: "Lisbon",
      lat: 38.7,
      lon: -9.1,
    });
    expect(normalizePlace({ name: "Nowhere", lat: 200, lon: 0 })).toBeNull();
    expect(normalizePlace("Lisbon")).toBeNull();
    expect(normalizePlace(null)).toBeNull();
  });
});
