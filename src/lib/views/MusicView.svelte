<script lang="ts">
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../app/state.svelte";
  import { music } from "../music/player.svelte";
  import { isTauri } from "../fs/tauriStore";
  import MusicWidget from "../dashboard/widgets/MusicWidget.svelte";

  $effect(() => {
    const folder = app.settings.musicFolder;
    if (folder && isTauri() && music.tracks.length === 0) music.loadFolder(folder);
  });

  async function chooseFolder() {
    const folder = await open({ directory: true, title: "Choose your music folder" });
    if (typeof folder !== "string") return;
    await app.updateSettings({ musicFolder: folder });
    await music.loadFolder(folder);
  }
</script>

<section class="music">
  <div class="player card"><MusicWidget /></div>

  <div class="sources">
    <div class="card source">
      <h2>Local files</h2>
      <p class="muted">
        {app.settings.musicFolder || "Play MP3, FLAC, OGG, WAV and M4A files from your computer."}
      </p>
      <div class="row">
        {#if isTauri()}<button onclick={chooseFolder}>Choose music folder</button>{/if}
        <label class="button">
          Add files
          <input
            type="file"
            accept="audio/*"
            multiple
            hidden
            onchange={(e) => e.currentTarget.files && music.addFiles(e.currentTarget.files)}
          />
        </label>
      </div>
    </div>
    <div class="card source">
      <h2>YouTube Music</h2>
      <p class="muted">
        Opens YouTube Music in its own window. Sign in once with your Google account and your
        playlists and Premium work as usual. LifeHQ shows what's playing and controls it.
      </p>
      <button class="primary" onclick={() => music.openYoutube()}>Open YouTube Music</button>
    </div>
  </div>

  <ol class="queue">
    {#each music.tracks as track, i (track.url)}
      <li>
        <button class="ghost" class:now={i === music.index} onclick={() => music.playTrack(i)}>
          {track.title}
        </button>
      </li>
    {/each}
  </ol>
</section>

<style>
  .music {
    max-width: 52rem;
    margin: 0 auto;
    padding: 1.5rem 2rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    height: 100%;
    overflow: auto;
  }
  .player {
    padding: 1.5rem;
    height: 14rem;
  }
  .sources {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }
  .source {
    padding: 1rem 1.2rem;
  }
  h2 {
    margin: 0 0 0.3rem;
    font-size: 1.05rem;
  }
  .row {
    display: flex;
    gap: 0.5rem;
  }
  .button {
    background: var(--panel-2);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    padding: 0.4rem 0.8rem;
    cursor: pointer;
  }
  .queue button {
    width: 100%;
    text-align: left;
  }
  .queue .now {
    color: var(--accent);
    font-weight: 600;
  }
</style>
