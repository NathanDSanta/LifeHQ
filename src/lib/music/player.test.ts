import { vi } from "vitest";
import type { Other } from "./player.svelte";

const calls: [string, unknown][] = [];
let playing: Other[] = [];
vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (p: string) => p,
  invoke: async (name: string, args: unknown) => {
    if (name === "media_playing") return playing;
    calls.push([name, args]);
  },
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: async () => () => {} }));

const { music } = await import("./player.svelte");

const spotify: Other = {
  id: "s",
  app: "Spotify",
  title: "Riptide",
  artist: "Vance",
  playing: true,
};
const video: Other = { id: "f", app: "Firefox", title: "A talk", artist: "", playing: false };

beforeEach(() => {
  calls.length = 0;
  playing = [];
});

describe("music from other apps", () => {
  it("shows and controls what's already playing, and lets go when it closes", async () => {
    playing = [video, spotify];
    await music.look();
    expect([music.title, music.artist, music.from, music.playing]).toEqual([
      "Riptide",
      "Vance",
      "Spotify",
      true,
    ]);
    music.next();
    expect(calls).toEqual([["media_control", { id: "s", action: "next" }]]);

    // Paused, it stays under the controls.
    playing = [video, { ...spotify, playing: false }];
    await music.look();
    expect([music.from, music.playing]).toEqual(["Spotify", false]);

    playing = [];
    await music.look();
    expect([music.source, music.title, music.playing]).toEqual(["local", "", false]);
  });

  it("switches to another app, pausing the first", async () => {
    playing = [spotify, video];
    await music.look();
    music.pick(video);
    expect(music.from).toBe("Firefox");
    expect(calls).toEqual([
      ["media_control", { id: "s", action: "pause" }],
      ["media_control", { id: "f", action: "toggle" }],
    ]);
  });

  it("keeps your own music when it's playing", async () => {
    music.source = "local";
    music.title = "Mine";
    music.playing = true;
    playing = [spotify];
    await music.look();
    expect(music.title).toBe("Mine");
  });
});
