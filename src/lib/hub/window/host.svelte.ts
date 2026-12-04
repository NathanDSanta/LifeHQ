import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { app, type ViewId } from "../../app/state.svelte";
import { noteIndex } from "../../app/noteIndex.svelte";
import { isTauri } from "../../fs/tauriStore";
import { music } from "../../music/player.svelte";
import { onSettingsChanged } from "../../app/settingsSync";
import { EVENTS, receive, send, type MusicAction, type MusicState } from "./bridge";

const VIEWS: ViewId[] = ["dashboard", "diary", "notes", "tasks", "music", "settings"];

let serving = false;

/**
 * Opens the 3D hub in its own window, or brings it to the front.
 * Returns false outside the desktop app, where the hub stays inside the page.
 * Call it from the main window: it also starts answering the hub window.
 */
export async function openHubWindow(): Promise<boolean> {
  if (!isTauri()) return false;
  serveHub();
  await invoke("hub_open");
  return true;
}

/** The main window's side of the bridge: runs once, the first time the hub opens. */
function serveHub() {
  if (serving) return;
  serving = true;
  receive<string>(EVENTS.open, openFromHub);
  receive(EVENTS.vaultChanged, () => {
    app.changed();
    noteIndex.reload();
  });
  receive<MusicAction>(EVENTS.musicControl, controlMusic);
  receive(EVENTS.musicAsk, shareMusic);
  // The hub window saves settings too (your character, pets, room); keep ours in step.
  onSettingsChanged((next) => (app.settings = { ...next, mode: app.settings.mode }));
  $effect.root(() => {
    $effect(shareMusic);
  });
}

function openFromHub(target: string) {
  if (VIEWS.includes(target as ViewId)) app.go(target as ViewId);
  else if (target) app.open(target);
  const main = getCurrentWindow();
  main
    .show()
    .then(() => main.setFocus())
    .catch(() => {});
}

function controlMusic(action: MusicAction) {
  if (action === "youtube") music.openYoutube();
  else music[action]();
}

function shareMusic() {
  const state: MusicState = {
    title: music.title,
    artist: music.artist,
    playing: music.playing,
    source: music.source,
  };
  send(EVENTS.musicState, state);
}
