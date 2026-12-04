<script lang="ts">
  import FileTree from "./FileTree.svelte";
  import Icon from "../ui/Icon.svelte";
  import { app } from "../app/state.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import { isIndexFile } from "../vault/folderIndex";
  import type { Entry } from "../fs/types";

  let { dir = "", depth = 0 }: { dir?: string; depth?: number } = $props();

  let entries = $state<Entry[]>([]);
  let open = $state<Record<string, boolean>>({});
  let indexed = $state<Record<string, boolean>>({});

  $effect(() => {
    void app.revision;
    load(dir);
  });

  async function load(d: string) {
    if (!app.vault) return;
    entries = await app.vault.list(d);
    for (const e of entries) if (e.isDir) indexed[e.path] = await app.vault.isIndexed(e.path);
  }

  /** The folder Index toggle: adds or removes the folder's Index.md hub. */
  async function toggleIndex(folder: string) {
    const vault = app.vault!;
    if (!indexed[folder]) await vault.enableIndex(folder);
    else if (!(await vault.disableIndex(folder))) {
      const sure = confirm("This Index.md has your own writing in it. Delete it anyway?");
      if (sure) await vault.disableIndex(folder, true);
    }
    app.changed();
  }
</script>

<ul style:--depth={depth}>
  {#each entries as entry (entry.path)}
    <li>
      {#if entry.isDir}
        <div class="row">
          <button class="ghost name" onclick={() => (open[entry.path] = !open[entry.path])}>
            <Icon name="folder" size={16} />
            {entry.name}
          </button>
          <button
            class="ghost index"
            class:on={indexed[entry.path]}
            title={indexed[entry.path]
              ? "Index on: open Index.md, or click to turn off"
              : "Add an Index.md hub to this folder"}
            onclick={() => toggleIndex(entry.path)}
          >
            <Icon name="index" size={14} />
          </button>
        </div>
        {#if open[entry.path]}<FileTree dir={entry.path} depth={depth + 1} />{/if}
      {:else if entry.name.endsWith(".md")}
        <button
          class="ghost name file"
          class:active={workspace.activePath === entry.path}
          class:hub={isIndexFile(entry.path)}
          onclick={() => app.open(entry.path)}
        >
          <Icon name={isIndexFile(entry.path) ? "index" : "file"} size={16} />
          {entry.name.replace(/\.md$/, "")}
        </button>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0 0 0 calc(var(--depth) * 0.8rem);
  }
  .row {
    display: flex;
  }
  .name {
    display: flex;
    gap: 0.4rem;
    align-items: center;
    width: 100%;
    text-align: left;
    padding: 0.3rem 0.5rem;
  }
  .file {
    color: var(--muted);
  }
  .file.active {
    color: var(--text);
    background: var(--panel-2);
  }
  .file.hub {
    color: var(--accent-2);
  }
  .index {
    opacity: 0.35;
    padding: 0.3rem;
  }
  .row:hover .index,
  .index.on {
    opacity: 1;
  }
  .index.on {
    color: var(--accent-2);
  }
</style>
