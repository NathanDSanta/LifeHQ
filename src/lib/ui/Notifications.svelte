<script lang="ts">
  import { flip } from "svelte/animate";
  import { notify } from "./notify.svelte";
  import { rise } from "./motion";
</script>

<!-- One line at the bottom, out of the way of the writing. Click it to dismiss it. -->
<div class="stack" aria-live="polite">
  {#each notify.messages as message (message.id)}
    <div class="message float {message.level}" transition:rise animate:flip={{ duration: 200 }}>
      <button class="ghost text" onclick={() => notify.dismiss(message.id)}>{message.text}</button>
      {#if message.action}
        {@const action = message.action}
        <button class="ghost act" onclick={() => (notify.dismiss(message.id), void action.run())}>
          {action.label}
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .stack {
    position: fixed;
    z-index: 65;
    bottom: 24px;
    left: 0;
    right: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
    pointer-events: none;
  }
  .message {
    pointer-events: auto;
    display: flex;
    align-items: center;
    max-width: min(520px, calc(100vw - 32px));
    padding: 4px;
    border-radius: 12px;
  }
  .text {
    min-height: 32px;
    padding: 4px 12px;
    text-align: left;
    color: var(--text);
  }
  .text:hover:not(:disabled) {
    background: none;
  }
  .act {
    color: var(--accent);
    font-weight: 500;
  }
  .error .text {
    color: var(--danger);
  }
</style>
