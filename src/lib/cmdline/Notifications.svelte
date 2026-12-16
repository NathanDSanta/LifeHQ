<script lang="ts">
  import { fly } from "svelte/transition";
  import { notify } from "./notify.svelte";
</script>

<!-- noice.nvim-style messages, top right. <C-k> dismisses them all. -->
<div class="stack" aria-live="polite">
  {#each notify.messages as message (message.id)}
    <div class="message {message.level}" transition:fly={{ x: 24, duration: 160 }}>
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
    z-index: 55; /* above the settings overlay */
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
    display: flex;
    align-items: center;
    max-width: 26rem;
    font-size: 0.85rem;
    background: var(--panel);
    border: 1px solid var(--line);
    border-left: 3px solid var(--accent);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow);
  }
  .text {
    text-align: left;
    padding: 0.5rem 0.8rem;
    border: none;
  }
  .act {
    color: var(--accent);
    font-weight: 600;
    padding: 0.5rem 0.8rem 0.5rem 0.2rem;
    border: none;
  }
  .message.warn {
    border-left-color: var(--muted);
  }
  .message.error {
    border-left-color: var(--danger);
  }
</style>
