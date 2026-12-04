<script lang="ts">
  import { fly } from "svelte/transition";
  import { notify } from "./notify.svelte";
</script>

<!-- noice.nvim-style messages, top right. <C-k> dismisses them all. -->
<div class="stack" aria-live="polite">
  {#each notify.messages as message (message.id)}
    <button
      class="message {message.level}"
      transition:fly={{ x: 24, duration: 160 }}
      onclick={() => notify.dismiss(message.id)}
    >
      {message.text}
    </button>
  {/each}
</div>

<style>
  .stack {
    position: fixed;
    z-index: 50;
    top: 3.3rem;
    right: 0.8rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    align-items: flex-end;
    pointer-events: none;
  }
  .message {
    pointer-events: auto;
    max-width: 26rem;
    text-align: left;
    font-size: 0.85rem;
    padding: 0.5rem 0.8rem;
    background: var(--panel);
    border: 1px solid var(--line);
    border-left: 3px solid var(--accent-2);
    box-shadow: var(--shadow);
  }
  .message.warn {
    border-left-color: var(--warm);
  }
  .message.error {
    border-left-color: var(--danger);
  }
</style>
