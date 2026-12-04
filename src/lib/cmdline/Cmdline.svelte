<script lang="ts">
  import { tick } from "svelte";
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { flash } from "../editor/flash.svelte";
  import { activeEditor } from "../editor/editors";
  import { ACTIONS } from "../keys/actions";
  import { workspace } from "../workspace/workspace.svelte";
  import Icon from "../ui/Icon.svelte";
  import { cmdline } from "./cmdline.svelte";
  import { COMMANDS, runEx } from "./commands";
  import { completions, type Item } from "./completions";
  import { normalKey } from "./cmdlineVim";

  let input = $state<HTMLInputElement>();
  let selected = $state(0);

  const items = $derived(
    cmdline.open
      ? completions(cmdline.kind, cmdline.text, {
          commands: COMMANDS,
          notes: noteIndex.notes,
          actions: ACTIONS,
        })
      : [],
  );

  // Focus the input when it opens; give the focus back to the note when it closes.
  $effect(() => {
    if (cmdline.open) tick().then(() => input?.focus());
    else tick().then(() => activeEditor(workspace.activePath)?.focus());
  });

  $effect(() => {
    void items;
    selected = 0;
  });

  /** Typing ":" at the start of a search switches to commands, as in noice. */
  function onInput() {
    if (cmdline.kind === "search" && cmdline.text.startsWith(":")) {
      cmdline.kind = "ex";
      cmdline.text = cmdline.text.slice(1);
    }
  }

  async function submit(split = false) {
    const text = cmdline.text;
    const item = items[selected];
    const kind = cmdline.kind;
    cmdline.close();
    if (kind === "ex") return runEx(text);
    if (item?.path) return openNote(item.path, split);
    if (text.trim()) await runEx(`edit ${text.trim()}`);
  }

  function openNote(path: string, split: boolean) {
    if (split) workspace.split("vertical", { kind: "note", path });
    else app.open(path);
  }

  function pick(item: Item) {
    if (item.path && cmdline.kind === "search") {
      cmdline.close();
      return openNote(item.path, false);
    }
    cmdline.text = item.fill;
    input?.focus();
  }

  function move(step: number) {
    if (items.length) selected = (selected + step + items.length) % items.length;
  }

  function onKey(event: KeyboardEvent) {
    event.stopPropagation();
    if (cmdline.normal) return normalMode(event);
    const { key, ctrlKey, shiftKey } = event;
    if (key === "Escape") {
      event.preventDefault();
      if (app.settings.vimMode) cmdline.normal = true;
      else cmdline.close();
    } else if (key === "Enter") {
      event.preventDefault();
      void submit(ctrlKey || shiftKey);
    } else if (key === "Tab") {
      event.preventDefault();
      if (items[selected]) cmdline.text = items[selected].fill;
      move(shiftKey ? -1 : 1);
    } else if (key === "ArrowDown" || (ctrlKey && key === "n")) {
      event.preventDefault();
      move(1);
    } else if (key === "ArrowUp" || (ctrlKey && key === "p")) {
      event.preventDefault();
      move(-1);
    } else if (key === "Backspace" && cmdline.text === "") {
      event.preventDefault();
      cmdline.close();
    }
  }

  /** The cmdline's own normal mode. <Space> (leader) swaps between commands and search. */
  function normalMode(event: KeyboardEvent) {
    event.preventDefault();
    const { key } = event;
    if (key === "Escape" || key === "q") return cmdline.close();
    if (key === " ") return cmdline.swap();
    if (key === "Enter") return void submit();
    if (key === "j") return move(1);
    if (key === "k") return move(-1);
    if (key === ":" && cmdline.kind === "search") return cmdline.openEx();
    if (key === "/" && cmdline.kind === "ex") return cmdline.openSearch();
    const state = { text: cmdline.text, cursor: input?.selectionStart ?? cmdline.text.length };
    const result = normalKey(state, key);
    if (!result) return;
    cmdline.text = result.text;
    cmdline.normal = !result.insert;
    tick().then(() => input?.setSelectionRange(result.cursor, result.cursor));
  }

  const label = $derived(cmdline.kind === "ex" ? "Cmdline" : "Search notes");
</script>

{#if cmdline.open}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={() => cmdline.close()}></div>
  <div class="cmdline" class:normal={cmdline.normal} role="dialog" aria-label={label}>
    <div class="title">
      <Icon name={cmdline.kind === "ex" ? "keyboard" : "search"} size={13} />
      {label}
      {#if cmdline.normal}<span class="badge">NORMAL · Space swaps</span>{/if}
    </div>
    <div class="line">
      <span class="prompt">{cmdline.kind === "ex" ? ":" : ""}</span>
      {#if cmdline.kind === "search"}<Icon name="search" size={16} />{/if}
      <input
        bind:this={input}
        bind:value={cmdline.text}
        oninput={onInput}
        onkeydown={onKey}
        spellcheck="false"
        autocomplete="off"
        placeholder={cmdline.kind === "ex"
          ? "write, vsplit, Today, set novim…"
          : "Type to find a note, Enter to open, : for commands"}
      />
    </div>
    {#if items.length}
      <ul class="menu">
        {#each items as item, i (item.fill + i)}
          <li>
            <button class="ghost" class:sel={i === selected} onclick={() => pick(item)}>
              <span class="label">{item.label}</span>
              <span class="detail">{item.detail}</span>
              {#if item.preview}<span class="preview">{item.preview}</span>{/if}
            </button>
          </li>
        {/each}
      </ul>
    {:else if cmdline.kind === "search" && cmdline.text.trim()}
      <p class="hint muted">No note called "{cmdline.text.trim()}". Enter creates it.</p>
    {/if}
  </div>
{/if}

{#if flash.mode}
  <div class="flash-prompt" aria-live="polite">
    <span class="bolt"><Icon name="bolt" size={14} /></span>
    {flash.mode === "search" ? "/" : flash.mode === "blocks" ? "Flash blocks" : "Flash"}
    <span class="pattern">{flash.pattern}</span>
    {#if !flash.showLabels}<span class="muted">(labels off, Ctrl+S)</span>{/if}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgb(0 0 0 / 0.25);
  }
  .cmdline {
    position: fixed;
    z-index: 41;
    top: 18vh;
    left: 50%;
    transform: translateX(-50%);
    width: min(40rem, 92vw);
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    animation: pop var(--quick) ease-out;
  }
  .cmdline.normal {
    border-color: var(--muted);
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translate(-50%, -6px) scale(0.98);
    }
  }
  .title {
    position: absolute;
    top: -0.7rem;
    left: 1rem;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0 0.45rem;
    background: var(--panel);
    color: var(--accent);
    font-size: 0.75rem;
    font-weight: 600;
  }
  .badge {
    color: var(--muted);
    font-family: var(--mono);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.7rem 0.9rem;
    color: var(--muted);
  }
  .prompt {
    font-family: var(--mono);
    color: var(--accent);
    font-weight: 700;
  }
  input {
    flex: 1;
    border: none;
    background: transparent;
    font-family: var(--mono);
    font-size: 1rem;
    padding: 0;
  }
  input:focus {
    outline: none;
  }
  .normal input {
    caret-color: var(--text);
  }
  .menu {
    list-style: none;
    margin: 0;
    padding: 0.3rem;
    border-top: 1px solid var(--line);
    max-height: 22rem;
    overflow: auto;
  }
  .menu button {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 0.8rem;
    width: 100%;
    text-align: left;
    padding: 0.4rem 0.6rem;
  }
  .menu button.sel {
    background: var(--panel-2);
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .label {
    font-weight: 600;
  }
  .detail {
    color: var(--muted);
    font-size: 0.82rem;
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .preview {
    grid-column: 1 / -1;
    color: var(--muted);
    font-size: 0.82rem;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .hint {
    margin: 0;
    padding: 0.5rem 1rem 0.8rem;
    font-size: 0.85rem;
  }
  .flash-prompt {
    position: fixed;
    z-index: 41;
    bottom: 1.2rem;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0.9rem;
    border-radius: 999px;
    background: var(--panel);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font-family: var(--mono);
    font-size: 0.9rem;
  }
  .bolt {
    display: inline-flex;
    color: var(--accent);
  }
  .pattern {
    color: var(--accent);
    min-width: 1ch;
  }
</style>
