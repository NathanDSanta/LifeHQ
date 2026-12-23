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
    gap: 24px;
    min-height: 56px;
    padding: 8px 0;
  }
  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .danger .label {
    color: var(--danger);
  }
  .hint {
    color: var(--muted);
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  .control {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .control :global(select),
  .control :global(input[type="text"]),
  .control :global(input[type="password"]) {
    width: 224px;
  }
</style>
