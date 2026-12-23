<script lang="ts">
  import { slide } from "svelte/transition";
  import FileTree from "./FileTree.svelte";
  import { app } from "../app/state.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import type { Entry } from "../fs/types";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { parseNote } from "../vault/frontmatter";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { dialog } from "../ui/dialog.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { folderMenu, noteMenu } from "../app/menus";
  import { moveInto } from "../app/fileActions";
  import { noteIcons } from "./icons.svelte";
  import { ease } from "../ui/motion";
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

  /** The folder Index toggle: adds or removes the folder's Index.md. */
  async function toggleIndex(folder: string) {
    const vault = app.vault!;
    if (!indexed[folder]) await vault.enableIndex(folder);
    else if (!(await vault.disableIndex(folder))) {
      const sure = await dialog.confirm({
        title: "Delete this Index note?",
        body: "It has your own writing in it.",
        confirm: "Delete",
        danger: true,
      });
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

<ul style:--depth={depth} style:--guide={color || "var(--line)"} class:nested={depth > 0}>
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
            <span class="turn" class:open={tree.open[entry.path]}>
              <LucideIcon name="chevron-right" size={14} />
            </span>
          </button>
        </div>
        {#if tree.open[entry.path]}
          <div transition:slide={{ duration: 200, easing: ease }}>
            <FileTree dir={entry.path} depth={depth + 1} range={sub} color={tint} />
          </div>
        {/if}
      {:else if entry.name.endsWith(".md")}
        <button
          class="ghost name file"
          class:active={workspace.activePath === entry.path}
          draggable="true"
          ondragstart={(e) => onDragStart(e, entry)}
          onclick={(e) =>
            e.ctrlKey || e.metaKey
              ? workspace.open({ kind: "note", path: entry.path })
              : app.open(entry.path)}
          onauxclick={(e) => e.button === 1 && workspace.open({ kind: "note", path: entry.path })}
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
  ul.nested {
    margin-left: 17px;
    padding-left: 6px;
    border-left: 1px solid color-mix(in srgb, var(--guide) 60%, transparent);
  }
  .row {
    border-radius: var(--radius-sm);
    transition: background-color var(--quick);
  }
  .row.drop {
    background: var(--accent-bg);
  }
  .name {
    display: flex;
    width: 100%;
    height: 30px;
    min-height: 0;
    padding: 0 10px;
    gap: 10px;
    justify-content: flex-start;
  }
  .name:active:not(:disabled) {
    transform: none;
  }
  .label {
    flex: 1;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .icon {
    display: inline-flex;
    flex: none;
    color: var(--muted);
  }
  .turn {
    display: inline-flex;
    color: var(--muted);
    opacity: 0;
    transition:
      transform var(--quick),
      opacity var(--quick);
  }
  .turn.open {
    transform: rotate(90deg);
  }
  .name:hover .turn {
    opacity: 1;
  }
  .file.active {
    color: var(--text);
    background: var(--panel-2);
  }
</style>
