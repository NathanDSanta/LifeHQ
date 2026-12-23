<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { noteTitle } from "../fs/path";
  import { dayLabel } from "../vault/daily";
  import { diaryDay } from "../vault/tasks";
  import { findLinks, plainLinks } from "../vault/links";

  let { path }: { path: string } = $props();

  /** Notes linking here, each with the line that holds the link, as context. */
  const backlinks = $derived.by(() => {
    const title = noteTitle(path);
    return noteIndex.notes
      .filter((n) => n.path !== path)
      .flatMap((n) => {
        const line = n.content
          .split("\n")
          .find((l) => findLinks(l).some((k) => k.target === title));
        return line ? [{ path: n.path, title: n.title, context: plainLinks(line).trim() }] : [];
      });
  });
</script>

<!-- Beside the writing when there is room, under it when there isn't, and nowhere when empty. -->
{#if backlinks.length}
  <aside>
    <h3>Links here</h3>
    {#each backlinks as link (link.path)}
      <button class="ghost" onclick={() => app.open(link.path)}>
        <span>{diaryDay(link.path) ? dayLabel(diaryDay(link.path)!) : link.title}</span>
        <span class="muted context">{link.context}</span>
      </button>
    {/each}
  </aside>
{/if}

<style>
  aside {
    display: flex;
    flex-direction: column;
    margin-top: 48px;
  }
  h3 {
    font-size: 13px;
    color: var(--muted);
  }
  button {
    display: block;
    margin: 0 -8px;
    padding: 6px 8px;
    text-align: left;
    font-size: 13px;
    line-height: 18px;
  }
  button span {
    display: block;
  }
  .context {
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  @container note (min-width: 1120px) {
    aside {
      position: absolute;
      top: 124px;
      left: calc(100% + 40px);
      width: 160px;
      margin: 0;
    }
  }
</style>
