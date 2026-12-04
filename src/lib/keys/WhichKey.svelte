<script lang="ts">
  import { keys } from "./keys.svelte";
  import { prettyKeys } from "./keyname";

  const typed = $derived(keys.pending ? ["Space", ...keys.pending.map((k) => prettyKeys(k))] : []);
</script>

<!-- which-key's "modern" preset: a panel at the bottom that appears with no delay. -->
{#if keys.pending}
  <div class="which-key" role="dialog" aria-label="Leader keys">
    <div class="title">
      <span class="typed">{typed.join(" ")}</span>
      <span class="muted">Esc to cancel · Backspace to go back</span>
    </div>
    <div class="grid">
      {#each keys.cheatsheet as entry (entry.key)}
        <div class="entry" class:group={entry.group}>
          <kbd>{prettyKeys(entry.key)}</kbd>
          <span class="arrow">→</span>
          <span class="label">{entry.group ? `+${entry.label}` : entry.label}</span>
        </div>
      {/each}
    </div>
  </div>
{/if}

<style>
  .which-key {
    position: fixed;
    z-index: 45;
    left: 50%;
    bottom: 1rem;
    transform: translateX(-50%);
    width: min(56rem, 94vw);
    padding: 0.9rem 1.1rem 1rem;
    background: var(--panel);
    border: 1px solid var(--accent);
    border-radius: 12px;
    box-shadow: var(--shadow);
    animation: rise var(--quick) ease-out;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translate(-50%, 8px);
    }
  }
  .title {
    display: flex;
    justify-content: space-between;
    margin-bottom: 0.6rem;
    font-size: 0.8rem;
  }
  .typed {
    font-family: var(--mono);
    color: var(--accent);
    font-weight: 700;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr));
    gap: 0.25rem 1.2rem;
  }
  .entry {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.88rem;
    white-space: nowrap;
  }
  kbd {
    min-width: 1.6rem;
    text-align: center;
    font-family: var(--mono);
    font-weight: 700;
    color: var(--accent);
  }
  .arrow {
    color: var(--muted);
  }
  .group .label {
    color: var(--accent);
    font-weight: 600;
  }
</style>
