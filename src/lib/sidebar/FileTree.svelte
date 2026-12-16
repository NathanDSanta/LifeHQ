<script lang="ts">
  import FileTree from "./FileTree.svelte";
  import Icon from "../ui/Icon.svelte";
  import { app } from "../app/state.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import { isIndexFile } from "../vault/folderIndex";
  import type { Entry } from "../fs/types";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { parseNote } from "../vault/frontmatter";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { folderMenu, noteMenu } from "../app/menus";
  import { moveInto } from "../app/fileActions";
  import { noteIcons } from "./icons.svelte";
  import { tree } from "./tree.svelte";
  import { defaultFolderIcon, defaultNoteIcon } from "./noteIcons";
  import { childRange, folderColor, paletteRange, type HueRange } from "./folderColors";
  import { dragged } from "./drag.svelte";

  let {
    dir = "",
    depth = 0,
    range = null,
    color = "",
  }: { dir?: string; depth?: number; range?: HueRange | null; color?: string } = $props();

  let entries = $state<Entry[]>([]);
  let indexed = $state<Record<string, boolean>>({});
  let dropTarget = $state<string | null>(null);

  $effect(() => {
    void app.revision;
    load(dir);
  });

  async function load(d: string) {
    if (!app.vault) return;
    const listed = await app.vault.list(d);
    for (const e of listed) if (e.isDir) indexed[e.path] = await app.vault.isIndexed(e.path);
    entries = listed;
  }

  const types = $derived(
    new Map(noteIndex.notes.map((n) => [n.path, parseNote(n.content).fields.type?.trim()])),
  );

  const palette = $derived(app.settings.folderColors);
  const folders = $derived(entries.filter((e) => e.isDir));
  /** The top level spreads over the whole palette; deeper levels share their parent's slice. */
  const levelRange = $derived(depth === 0 ? paletteRange(palette) : range);

  function rangeOf(entry: Entry): HueRange | null {
    if (!levelRange) return null;
    return childRange(levelRange, folders.indexOf(entry), folders.length);
  }

  function iconOf(entry: Entry): string {
    return noteIcons.chosen[entry.path] ?? fallbackOf(entry);
  }

  function fallbackOf(entry: Entry): string {
    return entry.isDir
      ? defaultFolderIcon(entry.name)
      : defaultNoteIcon(entry.path, types.get(entry.path));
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

  function onFolderMenu(event: MouseEvent, entry: Entry) {
    contextMenu.show(
      event,
      folderMenu(event, entry.path, {
        fallbackIcon: fallbackOf(entry),
        indexed: indexed[entry.path],
        toggleIndex: () => toggleIndex(entry.path),
      }),
    );
  }

  // Drag a note or folder onto a folder to move it there.
  function onDragStart(event: DragEvent, entry: Entry) {
    dragged.path = entry.path;
    event.dataTransfer?.setData("text/plain", entry.path);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  }

  function canDrop(folder: string): boolean {
    const from = dragged.path;
    return !!from && from !== folder && !folder.startsWith(from + "/");
  }

  function onDragOver(event: DragEvent, folder: string) {
    if (!canDrop(folder)) return;
    event.preventDefault();
    event.stopPropagation();
    dropTarget = folder;
  }

  function onDrop(event: DragEvent, folder: string) {
    event.preventDefault();
    event.stopPropagation();
    const from = dragged.path;
    dropTarget = null;
    dragged.path = null;
    if (from && canDrop(folder)) {
      tree.expand(folder);
      void moveInto(from, folder);
    }
  }
</script>

<ul style:--depth={depth} style:--guide={color || "transparent"} class:nested={depth > 0}>
  {#each entries as entry (entry.path)}
    <li>
      {#if entry.isDir}
        {@const sub = rangeOf(entry)}
        {@const tint = folderColor(palette, sub)}
        <div
          class="row"
          class:drop={dropTarget === entry.path}
          role="treeitem"
          aria-selected="false"
          aria-expanded={!!tree.open[entry.path]}
          tabindex="-1"
          ondragover={(e) => onDragOver(e, entry.path)}
          ondragleave={() => dropTarget === entry.path && (dropTarget = null)}
          ondrop={(e) => onDrop(e, entry.path)}
        >
          <button
            class="ghost name"
            draggable="true"
            ondragstart={(e) => onDragStart(e, entry)}
            onclick={() => tree.toggle(entry.path)}
            oncontextmenu={(e) => onFolderMenu(e, entry)}
          >
            <span class="icon" style:color={tint}>
              <LucideIcon name={iconOf(entry)} size={16} />
            </span>
            <span class="label">{entry.name}</span>
          </button>
          {#if indexed[entry.path]}
            <button
              class="ghost index on"
              title="Index on: click to remove the Index note"
              onclick={() => toggleIndex(entry.path)}
            >
              <Icon name="index" size={14} />
            </button>
          {/if}
        </div>
        {#if tree.open[entry.path]}
          <FileTree dir={entry.path} depth={depth + 1} range={sub} color={tint} />
        {/if}
      {:else if entry.name.endsWith(".md")}
        <button
          class="ghost name file"
          class:active={workspace.activePath === entry.path}
          class:hub={isIndexFile(entry.path)}
          draggable="true"
          ondragstart={(e) => onDragStart(e, entry)}
          onclick={() => app.open(entry.path)}
          oncontextmenu={(e) => contextMenu.show(e, noteMenu(e, entry.path, fallbackOf(entry)))}
        >
          <span class="icon"><LucideIcon name={iconOf(entry)} size={16} /></span>
          <span class="label">{entry.name.replace(/\.md$/, "")}</span>
        </button>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* A thin guide in the folder's colour shows what is inside it. */
  ul.nested {
    margin-left: 0.85rem;
    padding-left: 0.3rem;
    border-left: 1px solid color-mix(in srgb, var(--guide) 35%, transparent);
  }
  .row {
    display: flex;
    border-radius: var(--radius-sm);
  }
  .row.drop {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .name {
    display: flex;
    gap: 0.55rem;
    align-items: center;
    width: 100%;
    min-width: 0;
    text-align: left;
    padding: 0.28rem 0.5rem;
    border-radius: var(--radius-sm);
  }
  .name:hover {
    background: var(--panel-2);
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Just the glyph: no tile behind it, so the names stay the focus. */
  .icon {
    display: inline-flex;
    flex: 0 0 auto;
    color: var(--muted);
  }
  .file {
    color: var(--muted);
  }
  .file.active .icon {
    color: var(--accent);
  }
  .file.active {
    color: var(--text);
    background: var(--panel-2);
  }
  .file.hub {
    color: var(--accent);
  }
  .index {
    padding: 0.3rem;
    color: var(--accent);
  }
</style>
