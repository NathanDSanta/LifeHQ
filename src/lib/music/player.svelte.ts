import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "../fs/tauriStore";

export interface Track {
  title: string;
  url: string;
}

interface AudioFile {
  path: string;
  title: string;
}

interface YoutubeState {
  title: string;
  artist: string;
  playing: boolean;
}

/** Another app that's playing something, or has it paused. */
export interface Other {
  id: string;
  app: string;
  title: string;
  artist: string;
  playing: boolean;
}

/** How often to ask what other apps are playing, while the window can be seen. */
const LOOK_EVERY = 3_000;

/**
 * One music player for the whole app. It plays local files itself and
 * remote-controls the YouTube Music window, and whatever another app is playing.
 */
class MusicPlayer {
  source = $state<"local" | "youtube" | "other">("local");
  tracks = $state<Track[]>([]);
  index = $state(-1);
  playing = $state(false);
  title = $state("");
  artist = $state("");
  /** What other apps are playing. */
  others = $state.raw<Other[]>([]);
  /** The other app the controls are for. */
  private otherId = "";

  private audio = typeof Audio === "undefined" ? null : new Audio();

  constructor() {
    this.audio?.addEventListener("ended", () => this.next());
    if (isTauri()) listen<YoutubeState>("youtube-state", (e) => this.onYoutube(e.payload));
    if (isTauri()) {
      void this.look();
      // shortcut: asks every few seconds, listen for changes instead if that ever shows.
      setInterval(() => document.visibilityState === "visible" && this.look(), LOOK_EVERY);
      document.addEventListener("visibilitychange", () => void this.look());
    }
  }

  /** Desktop: every audio file in a folder (and its sub-folders). */
  async loadFolder(folder: string) {
    const files = await invoke<AudioFile[]>("music_scan", { dir: folder });
    this.tracks = files.map((f) => ({ title: f.title, url: convertFileSrc(f.path) }));
    this.index = -1;
  }

  /** Any platform: files picked with a file input. */
  addFiles(files: FileList) {
    const added = [...files].map((f) => ({
      title: f.name.replace(/\.[^.]+$/, ""),
      url: URL.createObjectURL(f),
    }));
    this.tracks = [...this.tracks, ...added];
  }

  /** Where the music comes from: "Spotify", "YouTube Music", or nothing for your own files. */
  get from(): string {
    if (this.source === "youtube") return "YouTube Music";
    return this.other?.app ?? "";
  }

  private get other(): Other | undefined {
    return this.source === "other" ? this.others.find((o) => o.id === this.otherId) : undefined;
  }

  /** Asks what other apps are playing. If nothing plays here, the controls are for that. */
  async look() {
    try {
      this.others = await invoke<Other[]>("media_playing");
    } catch {
      this.others = [];
    }
    const mine = this.source !== "other" && this.playing;
    if (mine) return;
    // What's under the controls stays there, unless it stopped and something else is playing.
    const playing = this.other?.playing ? this.other : this.others.find((o) => o.playing);
    if (playing) this.follow(playing);
    else if (this.other) this.follow(this.other);
    else if (this.source === "other") this.letGo();
  }

  /** Switches to another app: it plays, and everything else stops. */
  pick(other: Other) {
    this.audio?.pause();
    if (this.source === "youtube" && this.playing) this.youtube("toggle");
    this.quiet(other.id);
    this.follow(other);
    if (!other.playing) this.toggle();
  }

  /** Puts the controls on another app's music. */
  private follow(other: Other) {
    this.source = "other";
    this.otherId = other.id;
    this.title = other.title;
    this.artist = other.artist;
    this.playing = other.playing;
  }

  /** The other app closed: back to your own files. */
  private letGo() {
    this.source = "local";
    this.title = this.tracks[this.index]?.title ?? "";
    this.artist = "";
    this.playing = false;
  }

  private async tell(action: string, id = this.otherId) {
    await invoke("media_control", { id, action }).catch(() => {});
    // Players take a moment to say what they're doing now.
    setTimeout(() => void this.look(), 250);
  }

  /** Playing something pauses the other apps, so they don't sound together. */
  private quiet(except = "") {
    for (const o of this.others) if (o.playing && o.id !== except) void this.tell("pause", o.id);
  }

  playTrack(i: number) {
    if (!this.audio || !this.tracks[i]) return;
    this.quiet();
    this.source = "local";
    this.index = i;
    this.audio.src = this.tracks[i].url;
    this.title = this.tracks[i].title;
    this.artist = "";
    this.audio.play();
    this.playing = true;
  }

  toggle() {
    if (this.source === "youtube") return this.youtube("toggle");
    if (this.source === "other") {
      this.playing = !this.playing;
      return void this.tell("toggle");
    }
    if (!this.audio) return;
    if (this.index === -1) return this.playTrack(0);
    if (this.audio.paused) this.audio.play();
    else this.audio.pause();
    this.playing = !this.audio.paused;
  }

  next() {
    if (this.source === "youtube") return this.youtube("next");
    if (this.source === "other") return void this.tell("next");
    if (this.tracks.length) this.playTrack((this.index + 1) % this.tracks.length);
  }

  previous() {
    if (this.source === "youtube") return this.youtube("previous");
    if (this.source === "other") return void this.tell("previous");
    if (this.tracks.length)
      this.playTrack((this.index - 1 + this.tracks.length) % this.tracks.length);
  }

  async openYoutube() {
    this.audio?.pause();
    this.quiet();
    this.source = "youtube";
    this.title = "";
    this.artist = "";
    this.playing = false;
    if (isTauri()) await invoke("youtube_open");
    else window.open("https://music.youtube.com", "_blank");
  }

  private youtube(action: string) {
    if (isTauri()) invoke("youtube_control", { action });
  }

  private onYoutube(state: YoutubeState) {
    if (state.playing && this.source !== "youtube") {
      this.audio?.pause();
      this.quiet();
      this.source = "youtube";
    }
    if (this.source !== "youtube") return;
    this.title = state.title;
    this.artist = state.artist;
    this.playing = state.playing;
  }
}

export const music = new MusicPlayer();
