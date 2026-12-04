<script lang="ts">
  import PaneView from "./PaneView.svelte";
  import { workspace } from "./workspace.svelte";

  const layout = $derived(workspace.layout);
</script>

<div class="columns">
  {#each layout.columns as column, col (col)}
    <div class="column">
      {#each column as pane, row (row)}
        <PaneView
          {pane}
          {col}
          {row}
          focused={layout.focus.col === col && layout.focus.row === row}
        />
      {/each}
    </div>
  {/each}
</div>

<style>
  .columns {
    display: flex;
    height: 100%;
    gap: 1px;
    background: var(--line);
  }
  .column {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .column > :global(*) {
    flex: 1;
    min-height: 0;
  }
</style>
