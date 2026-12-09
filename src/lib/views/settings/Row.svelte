<script lang="ts">
  import type { Snippet } from "svelte";

  /** One setting: a name, one short line saying what it does, and its control on the right. */
  let {
    label,
    hint = "",
    danger = false,
    children,
  }: { label: string; hint?: string; danger?: boolean; children: Snippet } = $props();
</script>

<div class="row" class:danger>
  <div class="text">
    <span class="label">{label}</span>
    {#if hint}<span class="hint">{hint}</span>{/if}
  </div>
  <div class="control">{@render children()}</div>
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.5rem;
    padding: 0.75rem 0;
    border-top: 1px solid var(--line);
  }
  .row:first-of-type {
    border-top: none;
  }
  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }
  .label {
    font-weight: 500;
  }
  .danger .label {
    color: var(--danger);
  }
  .hint {
    color: var(--muted);
    font-size: 0.83rem;
  }
  .control {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .control :global(select),
  .control :global(input[type="text"]),
  .control :global(input[type="password"]) {
    width: 14rem;
  }
  .control :global(input[type="checkbox"]) {
    accent-color: var(--accent);
    width: 1.1rem;
    height: 1.1rem;
  }
</style>
