<script lang="ts">
  import { onMount } from "svelte";
  import { EditorState, Compartment, type Extension } from "@codemirror/state";
  import {
    EditorView,
    keymap,
    lineNumbers,
    drawSelection,
    highlightActiveLine,
  } from "@codemirror/view";
  import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
  import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
  import { closeBrackets } from "@codemirror/autocomplete";
  import { syntaxHighlighting, HighlightStyle } from "@codemirror/language";
  import { tags } from "@lezer/highlight";
  import { vim, getCM } from "@replit/codemirror-vim";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import { livePreview } from "./livePreview";
  import { flashField } from "./flash.svelte";
  import { setupVim } from "./vimSetup";
  import { markFocused, registerEditor, unregisterEditor } from "./editors";
  import { relativeLines } from "./relativeLines";
  import { runAction } from "../keys/actions";
  import { runEx } from "../cmdline/commands";
  import { linkCompletion } from "./linkComplete";
  import { scrollOff } from "./scrollOff";
  import { editorMenu } from "./editorMenu";
  import { contextMenu } from "../ui/menu.svelte";

  let { path, focused = false }: { path: string; focused?: boolean } = $props();

  /** The YAML header is kept aside so you only see and edit what you wrote. */
  let header = "";
  let saved = "";
  let host = $state<HTMLElement>();
  let view: EditorView | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const vimSlot = new Compartment();
  const numberSlot = new Compartment();
  const HEADER = /^---\n[\s\S]*?\n---\n/;

  const highlight = HighlightStyle.define([
    { tag: tags.heading, fontWeight: "700" },
    { tag: tags.monospace, fontFamily: "var(--mono)" },
    { tag: tags.quote, color: "var(--muted)" },
    { tag: tags.url, color: "var(--muted)" },
    { tag: tags.processingInstruction, color: "var(--muted)" },
  ]);

  onMount(() => {
    setupVim();
    void load();
    return () => {
      void flush();
      if (view) unregisterEditor(view);
      view?.destroy();
    };
  });

  async function load() {
    if (!app.vault) return;
    const content = await app.vault.read(path);
    header = HEADER.exec(content)?.[0] ?? "";
    saved = content;
    view = new EditorView({
      parent: host!,
      state: EditorState.create({ doc: content.slice(header.length), extensions: extensions() }),
    });
    registerEditor(view, path, flush);
    getCM(view)?.on("vim-mode-change", (e: { mode: string }) => (ui.vimMode = e.mode));
    placeCursor();
  }

  function extensions(): Extension[] {
    return [
      // Before Vim, so the [[ popup gets its keys first.
      linkCompletion(() => ({ notes: noteIndex.notes, files: noteIndex.files }), noteIndex.resolve),
      vimSlot.of(app.settings.vimMode ? vim({ status: false }) : []),
      numberSlot.of(numberGutter(app.settings.lineNumbers)),
      history(),
      drawSelection(),
      highlightActiveLine(),
      closeBrackets(),
      EditorView.lineWrapping,
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(highlight),
      livePreview(openLink),
      flashField,
      scrollOff(9), // as in settings.lua
      keymap.of([
        { key: "Mod-t", run: () => (runAction("diary.stamp"), true) },
        indentWithTab,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.updateListener.of((u) => u.docChanged && scheduleSave()),
      EditorView.domEventHandlers({
        focus: (_e, v) => (markFocused(v), false),
        contextmenu: (event, v) => (showMenu(event, v), true),
      }),
    ];
  }

  function numberGutter(mode: string): Extension {
    if (mode === "off") return [];
    return mode === "relative" ? relativeLines() : lineNumbers();
  }

  /** Puts the cursor where a link from the tasks list asked for, or at the end of a new note. */
  function placeCursor() {
    if (!view) return;
    const wanted = workspace.pendingLine;
    if (wanted?.path === path) {
      const headerLines = header ? header.split("\n").length - 1 : 0;
      const n = Math.min(Math.max(wanted.line - headerLines + 1, 1), view.state.doc.lines);
      const pos = view.state.doc.line(n).from;
      view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      workspace.pendingLine = null;
    }
    if (focused) view.focus();
  }

  function openLink(target: string) {
    const found = noteIndex.resolve(target);
    if (found) app.open(found);
    else void runEx(`edit ${target}`);
  }

  /** Right-click: moves the cursor there (unless inside the selection) and shows the menu. */
  function showMenu(event: MouseEvent, v: EditorView) {
    const pos = v.posAtCoords({ x: event.clientX, y: event.clientY });
    if (pos === null) return;
    const { from, to } = v.state.selection.main;
    if (pos < from || pos > to || from === to) v.dispatch({ selection: { anchor: pos } });
    contextMenu.show(
      event,
      editorMenu(v, pos, {
        open: openLink,
        openRight: (target) => {
          const found = noteIndex.resolve(target);
          if (found) workspace.openSplit({ kind: "note", path: found });
        },
        exists: (target) => noteIndex.resolve(target) !== null,
      }),
    );
  }

  /** Saves half a second after you stop typing. */
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 500);
  }

  async function flush() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    if (!view || !app.vault) return;
    const content = header + view.state.doc.toString();
    if (content === saved) return;
    saved = content;
    await app.vault.save(path, content);
    await noteIndex.reload();
  }

  // Settings change while the note is open.
  $effect(() => {
    const on = app.settings.vimMode;
    view?.dispatch({ effects: vimSlot.reconfigure(on ? vim({ status: false }) : []) });
    if (!on) ui.vimMode = "insert";
  });
  $effect(() => {
    const mode = app.settings.lineNumbers;
    view?.dispatch({ effects: numberSlot.reconfigure(numberGutter(mode)) });
  });

  // Focus follows the pane: <C-w>l lands you in the note on the right.
  $effect(() => {
    if (focused && view && !view.hasFocus) view.focus();
  });

  // The note changed on disk elsewhere (a task ticked on the Tasks page): show it, unless you are typing.
  $effect(() => {
    const note = noteIndex.notes.find((n) => n.path === path);
    if (!note || !view || note.content === saved || saveTimer) return;
    if (view.hasFocus && ui.vimMode === "insert") return;
    header = HEADER.exec(note.content)?.[0] ?? "";
    saved = note.content;
    const doc = note.content.slice(header.length);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: doc } });
  });
</script>

<div class="editor" bind:this={host}></div>

<style>
  .editor {
    font-size: 1.05rem;
  }
  .editor :global(.cm-editor) {
    background: transparent;
    color: var(--text);
  }
  .editor :global(.cm-editor.cm-focused) {
    outline: none;
  }
  .editor :global(.cm-scroller) {
    font-family: var(--font);
    line-height: 1.75;
    overflow: visible;
  }
  .editor :global(.cm-content) {
    padding: 0.5rem 0 3rem;
    caret-color: var(--accent);
  }
  .editor :global(.cm-gutters) {
    background: transparent;
    border: none;
    color: color-mix(in srgb, var(--muted) 60%, transparent);
    font-family: var(--mono);
    font-size: 0.75rem;
  }
  .editor :global(.cm-activeLine),
  .editor :global(.cm-activeLineGutter) {
    background: color-mix(in srgb, var(--text) 3%, transparent);
  }
  .editor :global(.cm-activeLineGutter) {
    color: var(--text);
  }
  .editor :global(.cm-selectionBackground),
  .editor :global(.cm-focused .cm-selectionBackground) {
    background: color-mix(in srgb, var(--accent) 30%, transparent) !important;
  }
  .editor :global(.cm-fat-cursor) {
    background: var(--accent) !important;
    color: var(--bg) !important;
    outline: none;
  }
  .editor :global(.cm-cursor) {
    border-left-color: var(--accent);
  }
  /* Live preview */
  .editor :global(.cm-lp-h) {
    font-weight: 700;
    line-height: 1.4;
  }
  .editor :global(.cm-lp-h1) {
    font-size: 1.9em;
    padding-top: 0.4em;
  }
  .editor :global(.cm-lp-h2) {
    font-size: 1.45em;
    padding-top: 0.3em;
  }
  .editor :global(.cm-lp-h3) {
    font-size: 1.2em;
  }
  .editor :global(.cm-lp-strong) {
    font-weight: 700;
  }
  .editor :global(.cm-lp-em) {
    font-style: italic;
  }
  .editor :global(.cm-lp-strike),
  .editor :global(.cm-lp-done) {
    text-decoration: line-through;
    color: var(--muted);
  }
  .editor :global(.cm-lp-code) {
    font-family: var(--mono);
    font-size: 0.9em;
    background: var(--panel-2);
    border-radius: 4px;
    padding: 0.1em 0.3em;
  }
  .editor :global(.cm-lp-codeblock) {
    font-family: var(--mono);
    font-size: 0.9em;
    background: var(--panel-2);
  }
  .editor :global(.cm-lp-quote) {
    border-left: 3px solid var(--accent);
    padding-left: 0.8em !important;
    color: var(--muted);
  }
  .editor :global(.cm-lp-link),
  .editor :global(.cm-lp-wikilink) {
    color: var(--accent);
    cursor: pointer;
  }
  .editor :global(.cm-lp-wikilink) {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    border-radius: 5px;
    padding: 0 0.2em;
  }
  .editor :global(.cm-lp-tag) {
    color: var(--accent);
  }
  .editor :global(.cm-lp-bullet) {
    color: var(--accent);
    font-weight: 700;
    padding-right: 0.2em;
  }
  .editor :global(.cm-lp-check) {
    accent-color: var(--accent);
    margin: 0 0.35em 0 0;
    vertical-align: -0.1em;
    cursor: pointer;
  }
  /* Project states: in progress is half filled, verification has a dot, cancelled a line. */
  .editor :global(.cm-lp-state) {
    display: inline-block;
    width: 0.95em;
    height: 0.95em;
    margin-right: 0.35em;
    vertical-align: -0.12em;
    border: 1.5px solid var(--accent);
    border-radius: 3px;
    cursor: pointer;
  }
  .editor :global(.cm-lp-state[data-mark="/"]) {
    background: linear-gradient(90deg, var(--accent) 50%, transparent 50%);
  }
  .editor :global(.cm-lp-state[data-mark="v"]) {
    background: radial-gradient(circle, var(--accent) 32%, transparent 36%);
  }
  .editor :global(.cm-lp-state[data-mark="-"]) {
    border-color: var(--muted);
    background: linear-gradient(var(--muted), var(--muted)) center / 70% 1.5px no-repeat;
  }
  .editor :global(.cm-lp-hr) {
    display: inline-block;
    width: 100%;
    border: none;
    border-top: 1px solid var(--line);
    margin: 0;
    vertical-align: middle;
  }
  /* Flash */
  .editor :global(.cm-flash-match) {
    background: color-mix(in srgb, var(--accent) 25%, transparent);
    border-radius: 3px;
  }
  .editor :global(.cm-flash-anchor) {
    position: relative;
  }
  /* The label sits on top of the match's first letter, as in flash.nvim. */
  .editor :global(.cm-flash-label) {
    position: absolute;
    left: 0;
    top: 0;
    padding: 0 0.15em;
    border-radius: 3px;
    background: var(--danger);
    color: #fff;
    font-family: var(--mono);
    font-weight: 700;
    line-height: inherit;
    z-index: 2;
  }
</style>
