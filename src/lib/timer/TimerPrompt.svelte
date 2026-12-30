<script lang="ts">
  import { rise } from "../ui/motion";
  import { clockTime } from "../vault/daily";
  import { studyTimer } from "./timer.svelte";

  /** Something in your week has begun: the timer starts only if you say you're doing it. */
  const block = $derived(studyTimer.suggestion);
</script>

{#if block}
  {#key `${block.item}${block.start}`}
    <aside class="float" transition:rise aria-live="polite">
      <p class="muted small">Planned until {clockTime(new Date(block.end))}</p>
      <h2>{block.title}</h2>
      <p>Are you doing it now?</p>
      <div class="actions">
        <button class="primary" onclick={() => studyTimer.begin(studyTimer.subjectOf(block))}>
          Yes, start the timer
        </button>
        <button class="ghost" onclick={() => studyTimer.decline(block)}>Not now</button>
      </div>
    </aside>
  {/key}
{/if}

<style>
  aside {
    position: fixed;
    z-index: 25;
    right: 20px;
    bottom: 20px;
    width: 288px;
    padding: 16px;
  }
  .actions {
    margin-top: 12px;
  }
</style>
