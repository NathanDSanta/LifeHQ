<script lang="ts">
  import { onMount } from "svelte";
  import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
  import { closeBrackets } from "@codemirror/autocomplete";
  import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
  import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
  import { EditorState, type Extension } from "@codemirror/state";
  import { EditorView, drawSelection, keymap, placeholder } from "@codemirror/view";
  import { tags } from "@lezer/highlight";
  import { openOrCreate } from "../app/create";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { noteTitle } from "../fs/path";
  import { keys } from "../keys/keys.svelte";
  import { noteSummary } from "../notes/summary";
  import { firstParagraph } from "../palette/search";
  import { planner } from "../planner/plannerStore.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { dailyTemplate } from "../vault/daily";
  import { diaryDay } from "../vault/tasks";
  import { workspace } from "../workspace/workspace.svelte";
  import { editorMenu, wrap } from "./editorMenu";
  import { markFocused, registerEditor, unregisterEditor } from "./editors";
  import { flashField } from "./flash.svelte";
  import { linkCompletion } from "./linkComplete";
  import { linkPreview, type Preview } from "./linkPreview";
  import { livePreview } from "./livePreview";
  import { scrollOff } from "./scrollOff";

  let {
    path,
    focused = false,
    words = $bindable(0),
  }: { path: string; focused?: boolean; words?: number } = $props();

  /** The YAML header is kept aside so you only see and edit what you wrote. */
  let header = "";
  let saved = "";
  let host = $state<HTMLElement>();
  let view: EditorView | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const HEADER = /^---\n[\s\S]*?\n---\n/;

  const highlight = HighlightStyle.define([
    { tag: tags.monospace, fontFamily: "var(--mono)" },
    { tag: tags.quote, color: "var(--soft)" },
    { tag: tags.url, color: "var(--muted)" },
    { tag: tags.processingInstruction, color: "var(--muted)" },
  ]);

  onMount(() => {
    void load();
    return () => {
      void flush();
      if (view) unregisterEditor(view);
      view?.destroy();
      view = null;
    };
  });

  async function load() {
    if (!app.vault) return;
    const day = diaryDay(path);
    // A day nobody wrote in yet has no file: it's made with the first words.
    const content = (await app.fileStore?.exists(path))
      ? await app.vault.read(path)
      : day
        ? dailyTemplate(new Date(`${day}T12:00`))
        : "";
    if (!host?.isConnected) return;
    header = HEADER.exec(content)?.[0] ?? "";
    saved = content;
    view = new EditorView({
      parent: host,
      state: EditorState.create({ doc: content.slice(header.length), extensions: extensions() }),
    });
    count();
    registerEditor(view, path, flush);
    placeCursor();
  }

  function extensions(): Extension[] {
    return [
      linkCompletion(() => ({ notes: noteIndex.notes, files: noteIndex.files }), noteIndex.resolve),
      history(),
      drawSelection(),
      closeBrackets(),
      EditorView.lineWrapping,
      placeholder(
        diaryDay(path)
          ? `Start writing. ${keys.hint("diary.stamp")} stamps the time.`
          : "Start writing",
      ),
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(highlight),
      livePreview(openLink),
      linkPreview(preview),
      flashField,
      scrollOff(4),
      keymap.of([
        { key: "Mod-b", run: (v) => wrap(v, "**") },
        { key: "Mod-i", run: (v) => wrap(v, "*") },
        indentWithTab,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.updateListener.of((u) => {
        if (!u.docChanged) return;
        count();
        scheduleSave();
      }),
      EditorView.contentAttributes.of({ "aria-label": noteTitle(path), spellcheck: "true" }),
      EditorView.domEventHandlers({
        focus: (_e, v) => (markFocused(v), false),
        contextmenu: (event, v) => (showMenu(event, v), true),
      }),
    ];
  }

  function count() {
    words = view?.state.doc.toString().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
  }

  /** Puts the cursor where a link from the tasks list asked for, or at the end of a short note. */
  function placeCursor() {
    if (!view) return;
    const wanted = workspace.pendingLine;
    if (wanted?.path === path) {
      const headerLines = header ? header.split("\n").length - 1 : 0;
      const n = Math.min(Math.max(wanted.line - headerLines + 1, 1), view.state.doc.lines);
      const pos = view.state.doc.line(n).to;
      view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      workspace.pendingLine = null;
    } else if (diaryDay(path)) {
      view.dispatch({ selection: { anchor: view.state.doc.length }, scrollIntoView: true });
    }
    if (focused && ui.naming !== path) view.focus();
  }

  function openLink(target: string) {
    void openOrCreate(target);
  }

  function preview(target: string): Preview | null {
    const found = noteIndex.resolve(target);
    const note = found && noteIndex.notes.find((n) => n.path === found);
    if (!note) return null;
    const { plan, fixed } = planner;
    return {
      title: note.title,
      summary: noteSummary(note.path, note.content, { notes: noteIndex.notes, plan, fixed })
        .slice(0, 3)
        .join(" · "),
      text: firstParagraph(note.content, 140),
    };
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
    const isNew = !noteIndex.notes.some((n) => n.path === path);
    saved = content;
    await app.vault.save(path, content);
    await noteIndex.reload();
    if (isNew) app.changed(); // a day's first words: its file joins the list
  }

  // Focus follows the pane.
  $effect(() => {
    if (focused && view && !view.hasFocus && ui.naming !== path) view.focus();
  });

  // The note changed on disk elsewhere (a task ticked on the Tasks page, a sync): show it,
  // unless there are words here still to be saved. Only what differs is replaced, so the
  // cursor stays where it is.
  $effect(() => {
    const note = noteIndex.notes.find((n) => n.path === path);
    if (!note || !view || note.content === saved || saveTimer) return;
    header = HEADER.exec(note.content)?.[0] ?? "";
    saved = note.content;
    const next = note.content.slice(header.length);
    const now = view.state.doc.toString();
    let from = 0;
    while (from < now.length && now[from] === next[from]) from++;
    let end = 0;
    while (end < Math.min(now.length, next.length) - from && now.at(-1 - end) === next.at(-1 - end))
      end++;
    view.dispatch({
      changes: { from, to: now.length - end, insert: next.slice(from, next.length - end) },
    });
    // This change is what is on disk: there is nothing to save.
    clearTimeout(saveTimer);
    saveTimer = undefined;
  });
</script>

<div class="editor" bind:this={host}></div>

<style>
  .editor {
    font-size: 17px;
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
    line-height: 29px;
    overflow: visible;
  }
  .editor :global(.cm-content) {
    padding: 0 0 40vh;
    caret-color: var(--accent);
  }
  .editor :global(.cm-line) {
    padding: 0;
  }
  .editor :global(.cm-placeholder) {
    color: var(--muted);
  }
  .editor :global(.cm-selectionBackground),
  .editor :global(.cm-focused .cm-selectionBackground) {
    background: color-mix(in srgb, var(--accent) 26%, transparent) !important;
  }
  .editor :global(.cm-cursor) {
    border-left: 2px solid var(--accent);
    margin-left: -1px;
  }
  /* Live preview */
  .editor :global(.cm-lp-h) {
    font-weight: 600;
  }
  .editor :global(.cm-lp-h1) {
    padding-top: 24px;
    font-size: 24px;
    line-height: 32px;
    letter-spacing: -0.01em;
  }
  .editor :global(.cm-lp-h2) {
    padding-top: 20px;
    font-size: 20px;
    line-height: 28px;
  }
  .editor :global(.cm-lp-h3) {
    padding-top: 12px;
  }
  .editor :global(.cm-lp-h:first-child) {
    padding-top: 0;
  }
  .editor :global(.cm-lp-strong) {
    font-weight: 600;
  }
  .editor :global(.cm-lp-em) {
    font-style: italic;
  }
  .editor :global(.cm-lp-strike) {
    text-decoration: line-through;
    color: var(--muted);
  }
  .editor :global(.cm-line) {
    text-decoration: line-through transparent;
    transition:
      color var(--move),
      text-decoration-color var(--move);
  }
  .editor :global(.cm-lp-done) {
    text-decoration-color: currentColor;
    color: var(--muted);
  }
  .editor :global(.cm-lp-code) {
    font-family: var(--mono);
    font-size: 0.88em;
    background: var(--panel-2);
    border-radius: 5px;
    padding: 2px 5px;
  }
  .editor :global(.cm-lp-codeblock) {
    padding: 0 16px;
    font-family: var(--mono);
    font-size: 14px;
    line-height: 24px;
    background: var(--panel);
  }
  .editor :global(.cm-lp-quote) {
    padding-left: 20px;
    color: var(--soft);
    font-style: italic;
  }
  .editor :global(.cm-lp-link),
  .editor :global(.cm-lp-wikilink) {
    color: var(--accent);
    cursor: pointer;
  }
  .editor :global(.cm-lp-wikilink) {
    text-decoration: underline transparent;
    text-underline-offset: 4px;
    transition: text-decoration-color var(--quick);
  }
  .editor :global(.cm-lp-wikilink:hover) {
    text-decoration-color: currentColor;
  }
  .editor :global(.cm-lp-tag) {
    color: var(--muted);
  }
  .editor :global(.cm-lp-bullet) {
    display: inline-block;
    width: 16px;
    color: var(--muted);
  }
  .editor :global(.cm-lp-check) {
    margin: 0 10px 0 0;
    vertical-align: -2px;
  }
  .editor :global(.cm-lp-meta) {
    display: inline-block;
    margin-left: 10px;
    font-size: 14px;
    color: var(--muted);
  }
  .editor :global(.cm-lp-late) {
    color: var(--danger);
  }
  /* Project states: in progress is half filled, verification has a dot, cancelled a line. */
  .editor :global(.cm-lp-state) {
    display: inline-block;
    position: relative;
    width: 16px;
    height: 16px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1.5px var(--accent);
    overflow: hidden;
    cursor: pointer;
  }
  .editor :global(.cm-lp-state::after) {
    content: "";
    position: absolute;
    inset: 5px;
    border-radius: 50%;
    background: var(--accent);
  }
  .editor :global(.cm-lp-state[data-mark="/"]::after) {
    inset: 0 50% 0 0;
    border-radius: 0;
  }
  .editor :global(.cm-lp-state[data-mark="-"]) {
    box-shadow: inset 0 0 0 1.5px var(--muted);
  }
  .editor :global(.cm-lp-state[data-mark="-"]::after) {
    inset: 7px 4px;
    border-radius: 0;
    background: var(--muted);
  }
  .editor :global(.cm-lp-hr) {
    display: inline-block;
    width: 100%;
    border: none;
    border-top: 1px solid var(--line);
    margin: 0;
    vertical-align: middle;
  }
  /* The margin: a time stands beside what was written then. */
  .editor :global(.cm-lp-timeline) {
    position: relative;
    height: 20px;
    line-height: 20px;
  }
  .editor :global(.cm-lp-time) {
    position: absolute;
    left: -64px;
    top: 20px;
    width: 40px;
    text-align: right;
    font-size: 13px;
    line-height: 29px;
    color: var(--muted);
  }
  .editor :global(.cm-lp-timing) {
    font-size: 13px;
    color: var(--accent);
  }
  @container note (max-width: 839px) {
    .editor :global(.cm-lp-timeline) {
      height: 36px;
    }
    .editor :global(.cm-lp-time) {
      left: 0;
      top: 12px;
      width: auto;
      line-height: 24px;
    }
  }
  /* Flash */
  .editor :global(.cm-flash-match) {
    background: var(--accent-bg);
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
    padding: 0 4px;
    border-radius: 4px;
    background: var(--accent);
    color: var(--on-accent);
    font: 600 14px/22px var(--mono);
    z-index: 2;
  }
  :global(.cm-tooltip:has(.cm-link-card)) {
    border: 0;
    background: none;
    z-index: 20;
  }
  :global(.cm-link-card) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 280px;
    margin-top: 6px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--panel);
    box-shadow: var(--shadow);
    color: var(--soft);
    font: 14px/20px var(--font);
    animation: link-card 200ms var(--ease);
  }
  :global(.cm-link-card strong) {
    font-weight: 500;
    color: var(--text);
  }
  :global(.cm-link-card span) {
    font-size: 13px;
  }
  :global(.cm-link-card p) {
    margin-top: 4px;
    color: var(--muted);
    font-size: 13px;
  }
  @keyframes -global-link-card {
    from {
      opacity: 0;
      transform: translateY(4px) scale(0.98);
    }
  }
</style>
