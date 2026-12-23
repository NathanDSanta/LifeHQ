<script lang="ts">
  import { openExternal } from "../app/external";
  import { safeHtml, type Base } from "./html";

  /** Writing from GitHub (a README, a description), shown safely. Links open in the browser. */
  let { html, base }: { html: string; base?: Base } = $props();

  function draw(node: HTMLElement, what: { html: string; base?: Base }) {
    node.replaceChildren(safeHtml(what.html, what.base));
    return {
      update: (next: typeof what) => node.replaceChildren(safeHtml(next.html, next.base)),
    };
  }

  function follow(event: MouseEvent) {
    const link = (event.target as Element).closest("a");
    if (!link) return;
    event.preventDefault();
    if (link.href) openExternal(link.href);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="html" use:draw={{ html, base }} onclick={follow} onauxclick={follow}></div>

<style>
  .html {
    font-size: 15px;
    line-height: 24px;
    overflow-wrap: anywhere;
  }
  .html :global(> :last-child) {
    margin-bottom: 0 !important;
  }
  .html :global(> :first-child) {
    margin-top: 0 !important;
  }
  .html :global(:is(p, ul, ol, pre, table, blockquote, dl, details)) {
    margin: 0 0 16px;
  }
  .html :global(:is(ul, ol)) {
    padding-left: 24px;
  }
  .html :global(li > :is(ul, ol)) {
    margin: 0;
  }
  .html :global(:is(h1, h2, h3, h4, h5, h6)) {
    margin: 32px 0 8px;
    font-weight: 500;
    color: var(--text);
  }
  .html :global(h1) {
    font: 400 24px/32px var(--title);
    letter-spacing: 0;
  }
  .html :global(h2) {
    font: 400 20px/28px var(--title);
  }
  .html :global(:is(h3, h4, h5, h6)) {
    font-size: 15px;
    line-height: 24px;
  }
  .html :global(img) {
    max-width: 100%;
    height: auto;
    vertical-align: middle;
    border-radius: 6px;
  }
  .html :global(pre) {
    padding: 12px 16px;
    overflow: auto;
    border-radius: var(--radius-sm);
    background: var(--panel-2);
    font: 13px/20px var(--mono);
    white-space: pre;
  }
  .html :global(pre code) {
    padding: 0;
    background: none;
    font-size: inherit;
  }
  .html :global(blockquote) {
    padding-left: 16px;
    border-left: 2px solid var(--line);
    color: var(--soft);
  }
  .html :global(table) {
    display: block;
    width: max-content;
    max-width: 100%;
    overflow: auto;
    border-collapse: collapse;
  }
  .html :global(:is(th, td)) {
    padding: 6px 12px;
    border: 1px solid var(--line);
    text-align: left;
  }
  .html :global(th) {
    font-weight: 500;
  }
  .html :global(hr) {
    height: 1px;
    margin: 24px 0;
    border: 0;
    background: var(--line);
  }
  .html :global(input) {
    margin-right: 8px;
    vertical-align: -2px;
  }
</style>
