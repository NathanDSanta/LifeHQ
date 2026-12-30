<script lang="ts">
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { isTauri } from "../fs/tauriStore";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import Popover from "../ui/Popover.svelte";
  import { music } from "./player.svelte";

  /** What's playing, and where it comes from. It opens over the sidebar's Music row. */
  void music.look();

  /** Other apps with something to play, besides the one shown. */
  const others = $derived(
    music.others.filter((o) => music.source !== "other" || o.title !== music.title),
  );

  const anchor =
    document.querySelector("[data-music]") ?? new DOMRect(16, window.innerHeight - 16, 0, 0);

  $effect(() => {
    const folder = app.settings.musicFolder;
    if (folder && isTauri() && music.tracks.length === 0) void music.loadFolder(folder);
  });

  async function chooseFolder() {
    const folder = await open({ directory: true, title: "Choose your music folder" });
    if (typeof folder !== "string") return;
    await app.updateSettings({ musicFolder: folder });
    await music.loadFolder(folder);
  }
</script>

<Popover {anchor} side="above" width={320} label="Music" onclose={() => (ui.music = false)}>
  <div class="now">
    <div class="what">
      <p>{music.title || "Nothing playing"}</p>
      {#if music.artist || music.from}
        <p class="muted small">{[music.artist, music.from].filter(Boolean).join(" · ")}</p>
      {/if}
    </div>
    <button class="ghost icon" aria-label="Previous track" onclick={() => music.previous()}>
      <LucideIcon name="skip-back" />
    </button>
    <button
      class="icon"
      aria-label={music.playing ? "Pause" : "Play"}
      onclick={() => music.toggle()}
    >
      <LucideIcon name={music.playing ? "pause" : "play"} />
    </button>
    <button class="ghost icon" aria-label="Next track" onclick={() => music.next()}>
      <LucideIcon name="skip-forward" />
    </button>
  </div>
  {#if music.tracks.length}
    <ol>
      {#each music.tracks as track, i (track.url)}
        <li>
          <button class="ghost" class:on={i === music.index} onclick={() => music.playTrack(i)}>
            {track.title}
          </button>
        </li>
      {/each}
    </ol>
  {/if}
  <div class="sources">
    {#each others as other (other.id)}
      <button
        class="ghost"
        title="Use these controls for {other.app}"
        onclick={() => music.pick(other)}
      >
        <LucideIcon name="app-window" />
        <span class="other">{other.app}: {other.title}</span>
      </button>
    {/each}
    <button class="ghost" onclick={() => music.openYoutube()}>
      <LucideIcon name="external-link" /> YouTube Music
    </button>
    {#if isTauri()}
      <button class="ghost" title={app.settings.musicFolder} onclick={chooseFolder}>
        <LucideIcon name="folder" />
        {app.settings.musicFolder ? "Change folder" : "Choose a folder"}
      </button>
    {/if}
    <label class="ghost">
      <LucideIcon name="plus" /> Add files
      <input
        type="file"
        accept="audio/*"
        multiple
        hidden
        onchange={(e) => e.currentTarget.files && music.addFiles(e.currentTarget.files)}
      />
    </label>
  </div>
</Popover>

<style>
  .now {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .what {
    flex: 1;
    min-width: 0;
  }
  .what p,
  ol button {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  ol {
    max-height: 240px;
    margin: 12px -8px 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }
  ol button {
    display: block;
    width: 100%;
    text-align: left;
  }
  ol button.on {
    color: var(--accent);
  }
  .sources {
    display: flex;
    flex-direction: column;
    margin: 12px -8px -8px;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }
  .sources > * {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 10px;
    height: 32px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    color: var(--soft);
    cursor: pointer;
    transition: background-color var(--quick);
  }
  .other {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sources > :hover {
    background: var(--panel-2);
    color: var(--text);
  }
</style>
