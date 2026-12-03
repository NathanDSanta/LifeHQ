<script lang="ts">
  import { music } from "../../music/player.svelte";
  import Icon from "../../ui/Icon.svelte";
</script>

<div class="music">
  <div class="disc" class:spin={music.playing}></div>
  <div class="info">
    <strong>{music.title || "Nothing playing"}</strong>
    <span class="muted">
      {music.artist || (music.source === "youtube" ? "YouTube Music" : "Local files")}
    </span>
  </div>
  <div class="controls">
    <button class="ghost" onclick={() => music.previous()} aria-label="Previous">
      <Icon name="prev" />
    </button>
    <button class="primary" onclick={() => music.toggle()} aria-label="Play or pause">
      <Icon name={music.playing ? "pause" : "play"} />
    </button>
    <button class="ghost" onclick={() => music.next()} aria-label="Next">
      <Icon name="next" />
    </button>
  </div>
</div>

<style>
  .music {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    height: 100%;
    text-align: center;
  }
  .disc {
    width: 4.5rem;
    aspect-ratio: 1;
    border-radius: 50%;
    background:
      radial-gradient(circle, var(--panel) 14%, transparent 15%),
      conic-gradient(var(--accent), var(--accent-2), var(--warm), var(--accent));
    box-shadow: 0 0 24px color-mix(in srgb, var(--accent) 40%, transparent);
  }
  .disc.spin {
    animation: spin 3s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
  .info {
    display: flex;
    flex-direction: column;
  }
  .controls {
    display: flex;
    gap: 0.4rem;
  }
</style>
