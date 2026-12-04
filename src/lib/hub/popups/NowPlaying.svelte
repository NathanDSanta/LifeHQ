<script lang="ts">
  import type { ConsoleContext } from "../console/programs";

  /** The speaker's panel: what is playing right now, with the usual buttons. */
  let { music }: { music: ConsoleContext["music"] } = $props();
</script>

<div class="playing">
  <div class="bars" class:on={music.playing} aria-hidden="true">
    {#each [0, 1, 2, 3, 4] as i (i)}<i style:animation-delay="{i * 0.13}s"></i>{/each}
  </div>
  {#if music.title}
    <h3>{music.title}</h3>
    <p>{music.artist || (music.playing ? "Playing" : "Paused")}</p>
  {:else}
    <h3>Nothing playing</h3>
    <p>Press play, or open YouTube Music.</p>
  {/if}
  <div class="controls">
    <button onclick={music.previous} aria-label="Previous">
      <svg viewBox="0 0 24 24"><path d="M19 20L9 12l10-8zM5 19V5" /></svg>
    </button>
    <button class="main" onclick={music.toggle} aria-label={music.playing ? "Pause" : "Play"}>
      {#if music.playing}
        <svg viewBox="0 0 24 24"><path d="M7 4h4v16H7zM13 4h4v16h-4z" /></svg>
      {:else}
        <svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" /></svg>
      {/if}
    </button>
    <button onclick={music.next} aria-label="Next">
      <svg viewBox="0 0 24 24"><path d="M5 4l10 8-10 8zM19 5v14" /></svg>
    </button>
  </div>
  <button class="yt" onclick={music.openYoutube}>Open YouTube Music</button>
</div>

<style>
  .playing {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    text-align: center;
    padding: 1rem;
  }
  h3 {
    margin: 0.6rem 0 0;
    font-size: 1.3rem;
  }
  p {
    margin: 0;
    opacity: 0.7;
  }
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 5px;
    height: 46px;
  }
  .bars i {
    width: 8px;
    height: 20%;
    border-radius: 4px;
    background: var(--hl);
  }
  .bars.on i {
    animation: bounce 0.9s ease-in-out infinite alternate;
  }
  @keyframes bounce {
    to {
      height: 100%;
    }
  }
  .controls {
    display: flex;
    gap: 0.8rem;
    margin-top: 0.8rem;
  }
  .controls button {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    padding: 0;
    display: grid;
    place-items: center;
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--hl) 50%, transparent);
    color: var(--fg);
  }
  .controls .main {
    width: 56px;
    height: 56px;
    background: var(--hl);
    color: var(--bg);
  }
  svg {
    width: 20px;
    height: 20px;
    fill: currentColor;
  }
  .yt {
    margin-top: 0.8rem;
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--hl) 40%, transparent);
    color: var(--fg);
    font-size: 0.82rem;
  }
</style>
