<script lang="ts">
  import { marked } from "marked";
  import { app } from "../app/state.svelte";

  let { text, resolve }: { text: string; resolve: (title: string) => string | null } = $props();

  /** Turns [[Target|Label]] into links the app can follow, then renders Markdown. */
  function render(markdown: string): string {
    const linked = markdown.replace(
      /!?\[\[([^\]|#^]+)[^\]|]*(?:\|([^\]]+))?\]\]/g,
      (_m, target: string, label?: string) =>
        `<a href="#" class="wikilink" data-target="${escape(target.trim())}">${escape((label ?? target).trim())}</a>`,
    );
    const clean = linked
      .replace(/^---\n[\s\S]*?\n---\n/, "") // frontmatter
      .replace(/%%[\s\S]*?%%/g, ""); // Obsidian comments, like the index markers
    return marked.parse(clean, { async: false });
  }

  function escape(s: string) {
    return s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  function follow(event: MouseEvent) {
    const link = (event.target as HTMLElement).closest<HTMLElement>("a.wikilink");
    if (!link) return;
    event.preventDefault();
    const path = resolve(link.dataset.target ?? "");
    if (path) app.open(path);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="markdown" onclick={follow}>
  {@html render(text)}
</div>

<style>
  .markdown {
    line-height: 1.7;
  }
  .markdown :global(a.wikilink) {
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    padding: 0 0.35em;
    border-radius: 6px;
    text-decoration: none;
  }
  .markdown :global(h2) {
    font-size: 1rem;
    color: var(--warm);
    font-family: var(--mono);
    margin-top: 1.6rem;
  }
  .markdown :global(ul) {
    padding-left: 1.2rem;
  }
</style>
