<script lang="ts">
  import { music } from "../../music/player.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
</script>

<div class="music">
  <div class="info">
    <span class="title">{music.title || "Nothing playing"}</span>
    <span class="muted">
      {music.artist || (music.source === "youtube" ? "YouTube Music" : "Local files")}
    </span>
  </div>
  <div class="controls">
    <button class="ghost icon" onclick={() => music.previous()} aria-label="Previous">
      <LucideIcon name="skip-back" />
    </button>
    <button class="icon" onclick={() => music.toggle()} aria-label="Play or pause">
      <LucideIcon name={music.playing ? "pause" : "play"} />
    </button>
    <button class="ghost icon" onclick={() => music.next()} aria-label="Next">
      <LucideIcon name="skip-forward" />
    </button>
  </div>
</div>

<style>
  .music {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    height: 100%;
    text-align: center;
  }
  .info {
    display: flex;
    flex-direction: column;
  }
  .title {
    font-size: 17px;
    line-height: 24px;
  }
  .controls {
    display: flex;
    gap: 4px;
  }
</style>
