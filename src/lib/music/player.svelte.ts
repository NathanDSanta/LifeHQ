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

/**
 * One music player for the whole app. It plays local files itself and
 * remote-controls the YouTube Music window. The hub's speakers read `level`.
 */
class MusicPlayer {
  source = $state<"local" | "youtube">("local");
  tracks = $state<Track[]>([]);
  index = $state(-1);
  playing = $state(false);
  title = $state("");
  artist = $state("");
  /** 0..1, pulses while music plays; drives furniture animation. */
  level = $state(0);

  private audio = typeof Audio === "undefined" ? null : new Audio();

  constructor() {
    this.audio?.addEventListener("ended", () => this.next());
    if (isTauri()) listen<YoutubeState>("youtube-state", (e) => this.onYoutube(e.payload));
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

  playTrack(i: number) {
    if (!this.audio || !this.tracks[i]) return;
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
    if (!this.audio) return;
    if (this.index === -1) return this.playTrack(0);
    if (this.audio.paused) this.audio.play();
    else this.audio.pause();
    this.playing = !this.audio.paused;
  }

  next() {
    if (this.source === "youtube") return this.youtube("next");
    if (this.tracks.length) this.playTrack((this.index + 1) % this.tracks.length);
  }

  previous() {
    if (this.source === "youtube") return this.youtube("previous");
    if (this.tracks.length)
      this.playTrack((this.index - 1 + this.tracks.length) % this.tracks.length);
  }

  async openYoutube() {
    this.audio?.pause();
    this.source = "youtube";
    if (isTauri()) await invoke("youtube_open");
    else window.open("https://music.youtube.com", "_blank");
  }

  /** Called every animation frame by whoever shows the music (the hub). */
  tick(time: number) {
    const beat = Math.max(0, Math.sin(time * 0.0075)) ** 4;
    this.level = this.playing ? 0.25 + 0.75 * beat : 0;
  }

  private youtube(action: string) {
    if (isTauri()) invoke("youtube_control", { action });
  }

  private onYoutube(state: YoutubeState) {
    if (state.playing && this.source !== "youtube") {
      this.audio?.pause();
      this.source = "youtube";
    }
    if (this.source !== "youtube") return;
    this.title = state.title;
    this.artist = state.artist;
    this.playing = state.playing;
  }
}

export const music = new MusicPlayer();
