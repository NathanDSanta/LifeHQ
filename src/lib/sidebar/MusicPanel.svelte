<script lang="ts">
  import { app } from "../app/state.svelte";
  import { music } from "../music/player.svelte";
  import MusicWidget from "../dashboard/widgets/MusicWidget.svelte";
</script>

<div class="player"><MusicWidget /></div>

<div class="sources">
  <button class="primary" onclick={() => music.openYoutube()}>YouTube Music</button>
  <button onclick={() => app.go("music")}>Local files…</button>
</div>

<h3>Queue</h3>
<ol>
  {#each music.tracks as track, i (track.url)}
    <li>
      <button class="ghost" class:now={i === music.index} onclick={() => music.playTrack(i)}>
        {track.title}
      </button>
    </li>
  {:else}
    <li class="muted">No local tracks yet. Open the music page to choose a folder.</li>
  {/each}
</ol>

<style>
  .player {
    height: 12rem;
  }
  .sources {
    display: flex;
    gap: 0.4rem;
    padding: 0 0.3rem;
  }
  .sources button {
    flex: 1;
    font-size: 0.85rem;
  }
  h3 {
    margin: 1rem 0.5rem 0.3rem;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0 0.3rem;
    font-size: 0.85rem;
  }
  ol button {
    width: 100%;
    text-align: left;
    padding: 0.25rem 0.4rem;
  }
  .now {
    color: var(--accent);
  }
</style>
