<script lang="ts">
  import { app } from "../app/state.svelte";
  import { moveInto, newFolderIn, newNoteIn } from "../app/fileActions";
  import { renameVault, vaultMenu } from "../app/menus";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { dragged } from "./drag.svelte";
  import FileTree from "./FileTree.svelte";
  import IconPicker from "./IconPicker.svelte";

  let dropping = $state(false);

  /** Dropping on the empty space below the tree moves it to the vault's top level. */
  function onDrop(event: DragEvent) {
    event.preventDefault();
    dropping = false;
    const from = dragged.path;
    dragged.path = null;
    if (from) void moveInto(from, "");
  }
</script>

<aside class="sidebar">
  <div class="row">
    <button
      class="ghost vault"
      title="Right-click for vault actions"
      ondblclick={renameVault}
      oncontextmenu={(e) => contextMenu.show(e, vaultMenu())}
    >
      {app.vaultName}
    </button>
    <span class="actions">
      <button class="ghost add" title="New note" onclick={() => newNoteIn("")}>
        <LucideIcon name="file-plus" size={15} />
      </button>
      <button class="ghost add" title="New folder" onclick={() => newFolderIn("")}>
        <LucideIcon name="folder-plus" size={15} />
      </button>
    </span>
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="body"
    class:dropping
    oncontextmenu={(e) => contextMenu.show(e, vaultMenu())}
    ondragover={(e) => dragged.path && (e.preventDefault(), (dropping = true))}
    ondragleave={() => (dropping = false)}
    ondrop={onDrop}
  >
    <FileTree />
  </div>
</aside>
<IconPicker />

<style>
  .sidebar {
    width: 16rem;
    flex: 0 0 16rem;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    min-height: 0;
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 0 0.4rem 1rem;
    border-radius: var(--radius-sm);
  }
  .body.dropping {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0.5rem 0.3rem 0.4rem;
  }
  .vault {
    min-width: 0;
    padding: 0.2rem 0.5rem;
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vault:hover {
    color: var(--text);
  }
  .actions {
    display: flex;
    flex: 0 0 auto;
  }
  .add {
    padding: 0.25rem;
    display: inline-flex;
    color: var(--muted);
  }
  .add:hover {
    color: var(--text);
  }
</style>
