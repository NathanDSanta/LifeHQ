import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration, parseRange } from "../vault/duration";
import {
  distanceKm,
  excerpt,
  findPins,
  findPlaces,
  formatDistance,
  nearby,
  parseLatLng,
  parseTrip,
  placeFileName,
  placeTemplate,
  readPlace,
} from "./places";

describe("durations", () => {
  it("reads what people write", () => {
    expect(parseDuration("45m")).toBe(45);
    expect(parseDuration("1h")).toBe(60);
    expect(parseDuration("1h30")).toBe(90);
    expect(parseDuration("1h 30m")).toBe(90);
    expect(parseDuration("90 min")).toBe(90);
    expect(parseDuration("1.5h")).toBe(90);
    expect(parseDuration("2 hours")).toBe(120);
    expect(parseDuration("30")).toBe(30);
    expect(parseDuration("soon")).toBeNull();
    expect(parseDuration("")).toBeNull();
    expect(formatDuration(90)).toBe("1h 30m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(120)).toBe("2h");
    expect(parseRange("45m-1h30")).toEqual({ min: 45, max: 90 });
    expect(parseRange("1h")).toEqual({ min: 60, max: 60 });
    expect(parseRange("nope")).toBeNull();
  });
});

describe("locations", () => {
  it("reads coordinates, Google Maps and OpenStreetMap links", () => {
    const at = { lat: 41.98587, lng: 2.82516 };
    expect(parseLatLng("41.98587, 2.82516")).toEqual(at);
    expect(parseLatLng("[41.98587, 2.82516]")).toEqual(at);
    expect(parseLatLng("geo:41.98587,2.82516")).toEqual(at);
    expect(parseLatLng("https://www.google.com/maps/place/X/@41.98587,2.82516,17z")).toEqual(at);
    expect(parseLatLng("https://maps.google.com/?q=41.98587,2.82516")).toEqual(at);
    expect(parseLatLng("https://www.openstreetmap.org/#map=17/41.98587/2.82516")).toEqual(at);
    expect(parseLatLng("120, 2")).toBeNull();
    expect(parseLatLng("Girona")).toBeNull();
  });

  it("reads trips", () => {
    expect(parseTrip("bus 50m")).toEqual({ mode: "bus", minutes: 50 });
    expect(parseTrip("car 15")).toEqual({ mode: "car", minutes: 15 });
    expect(parseTrip("Walk 1h")).toEqual({ mode: "walk", minutes: 60 });
    expect(parseTrip("teleport 1m")).toBeNull();
    expect(parseTrip("car")).toBeNull();
  });

  it("measures distances", () => {
    const girona = { lat: 41.9794, lng: 2.8214 };
    const barcelona = { lat: 41.3874, lng: 2.1686 };
    expect(distanceKm(girona, barcelona)).toBeGreaterThan(84);
    expect(distanceKm(girona, barcelona)).toBeLessThan(86);
    expect(formatDistance(0.347)).toBe("350 m");
    expect(formatDistance(1.24)).toBe("1.2 km");
  });
});

describe("place notes and pins", () => {
  const uni = placeTemplate({
    name: "Uni",
    category: "uni",
    address: "Plaça Sant Domènec 3",
    location: { lat: 41.98587, lng: 2.82516 },
  });
  const notes = [
    { path: "Places/Uni.md", content: `${uni}The library is on the second floor.` },
    {
      path: "Diary/2026-12-16.md",
      content: "Lunch at [Café Lisboa](geo:41.9861,2.8260) with Ana.\n[Far](geo:41.3874,2.1686)",
    },
    { path: "Places/Gym.md", content: "---\ntype: place\ncategory: gym\ntrip: car 10m\n---\n" },
    { path: "Notes/Plain.md", content: "Nothing here" },
  ];

  it("reads place notes, with or without a location", () => {
    const places = findPlaces(notes);
    expect(places.map((p) => p.name)).toEqual(["Uni", "Gym"]);
    expect(places[1]).toMatchObject({ category: "gym", location: null, trip: { mode: "car" } });
    expect(readPlace("Places/X.md", "---\ntype: place\ncategory: spaceport\n---\n").category).toBe(
      "other",
    );
  });

  it("pins notes with a location and geo: links", () => {
    const pins = findPins(notes);
    expect(pins.map((p) => p.name)).toEqual(["Uni", "Café Lisboa", "Far"]);
    expect(pins[0]).toMatchObject({
      category: "uni",
      excerpt: "The library is on the second floor.",
    });
    expect(pins[1]).toMatchObject({ path: "Diary/2026-12-16.md", line: 0 });
    expect(pins[1].excerpt).toBe("Lunch at Café Lisboa with Ana.");
    expect(nearby(pins[0], pins).map((n) => n.pin.name)).toEqual(["Café Lisboa"]);
  });

  it("makes short previews and safe file names", () => {
    expect(excerpt("# Title\nSee [[Ana Ruiz|Ana]] and ![](a.png) **now**")).toBe(
      "Title See Ana and now",
    );
    expect(excerpt("word ".repeat(100), 20)).toHaveLength(20);
    expect(placeFileName('Bar "El Racó": tapas/vins')).toBe("Bar El Racó tapas vins");
  });
});
