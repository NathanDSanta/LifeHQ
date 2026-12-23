<script lang="ts">
  import PaneView from "./PaneView.svelte";
  import { workspace } from "./workspace.svelte";

  const layout = $derived(workspace.layout);
  const split = $derived(layout.columns.length > 1 || layout.columns.some((c) => c.length > 1));
</script>

<div class="columns">
  {#each layout.columns as column, col (col)}
    <div class="column">
      {#each column as pane, row (row)}
        <PaneView
          {pane}
          {col}
          {row}
          {split}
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
  }
  .column {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .column + .column {
    border-left: 1px solid var(--line);
  }
  .column > :global(*) {
    flex: 1;
    min-height: 0;
  }
  .column > :global(* + *) {
    border-top: 1px solid var(--line);
  }
</style>
