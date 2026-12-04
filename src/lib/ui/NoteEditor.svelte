<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { insertStamp } from "../vault/daily";
  import type { NoteInfo } from "../vault/vault";
  import Markdown from "./Markdown.svelte";
  import Icon from "./Icon.svelte";

  let { path }: { path: string } = $props();

  /** The YAML header is kept aside so you only see and edit what you wrote. */
  let header = "";
  let text = $state("");
  let editing = $state(false);
  let backlinks = $state<NoteInfo[]>([]);
  let area = $state<HTMLTextAreaElement>();
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  const HEADER = /^---\n[\s\S]*?\n---\n/;

  $effect(() => {
    load(path);
  });

  async function load(p: string) {
    if (!app.vault) return;
    const content = await app.vault.read(p);
    header = HEADER.exec(content)?.[0] ?? "";
    text = content.slice(header.length);
    editing = text.trim() === "";
    backlinks = await app.vault.backlinks(p);
  }

  /** Saves half a second after you stop typing. */
  function scheduleSave() {
    clearTimeout(saveTimer);
    const target = path;
    const content = header + text;
    saveTimer = setTimeout(async () => {
      await app.vault?.save(target, content);
      await noteIndex.reload();
    }, 500);
  }

  function startEditing(cursorAtEnd = true) {
    editing = true;
    requestAnimationFrame(() => {
      area?.focus();
      if (cursorAtEnd) area?.setSelectionRange(text.length, text.length);
    });
  }

  function onKey(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "t") {
      event.preventDefault();
      stamp();
    }
  }

  /** Ctrl+T: insert "## 21:40" at the cursor, as you start writing. */
  function stamp() {
    const at = editing && area ? area.selectionStart : text.length;
    const result = insertStamp(text, at, new Date());
    text = result.text;
    scheduleSave();
    editing = true;
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(result.cursor, result.cursor);
    });
  }
</script>

<svelte:window onkeydown={(e) => !editing && onKey(e)} />

<div class="editor">
  <div class="tools">
    <button class="ghost" onclick={stamp} title="Stamp the time (Ctrl+T)">
      <Icon name="clock" /> Stamp
    </button>
    <button class="ghost" onclick={() => (editing ? (editing = false) : startEditing())}>
      <Icon name={editing ? "eye" : "edit"} />
      {editing ? "Read" : "Edit"}
    </button>
  </div>

  {#if editing}
    <textarea
      bind:this={area}
      bind:value={text}
      oninput={scheduleSave}
      onkeydown={onKey}
      onblur={() => text.trim() && (editing = false)}
      spellcheck="true"
      placeholder="Press Ctrl+T to stamp the time, then write."></textarea>
  {:else}
    <!-- Reading view; click anywhere to edit, like Obsidian. -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="page" onclick={(e) => !(e.target as HTMLElement).closest("a") && startEditing()}>
      <Markdown {text} resolve={noteIndex.resolve} />
    </div>
  {/if}

  {#if backlinks.length}
    <footer>
      <span class="muted">Linked from</span>
      {#each backlinks as note (note.path)}
        <button class="ghost chip" onclick={() => app.open(note.path)}>{note.title}</button>
      {/each}
    </footer>
  {/if}
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    height: 100%;
    max-width: 46rem;
    margin: 0 auto;
    width: 100%;
  }
  .tools {
    display: flex;
    gap: 0.25rem;
    justify-content: flex-end;
  }
  .tools button {
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
    color: var(--muted);
  }
  textarea,
  .page {
    flex: 1;
    width: 100%;
    background: transparent;
    border: none;
    resize: none;
    font-size: 1.05rem;
    line-height: 1.75;
    padding: 1rem 0.25rem;
    overflow: auto;
  }
  .page {
    cursor: text;
  }
  textarea {
    font-family: var(--mono);
    font-size: 0.98rem;
  }
  textarea:focus {
    outline: none;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
    padding: 0.6rem 0;
    border-top: 1px solid var(--line);
  }
  .chip {
    color: var(--accent);
  }
</style>
