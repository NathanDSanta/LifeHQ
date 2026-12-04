<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { noteTitle } from "../fs/path";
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

<!-- Always the same height and always at the bottom, however long the note is. -->
<footer>
  <div class="head">
    <span>Linked from</span>
    <span class="count">{backlinks.length}</span>
  </div>
  <div class="list">
    {#each backlinks as link (link.path)}
      <button class="ghost link" onclick={() => app.open(link.path)}>
        <strong>{link.title}</strong>
        <span class="muted">{link.context}</span>
      </button>
    {:else}
      <p class="muted">No notes link here yet. Type [[ in another note to link it.</p>
    {/each}
  </div>
</footer>

<style>
  footer {
    flex: 0 0 7.5rem;
    height: 7.5rem;
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  .head {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    padding: 0.4rem 1rem 0.2rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .count {
    background: var(--panel-2);
    border-radius: 999px;
    padding: 0 0.45rem;
  }
  .list {
    flex: 1;
    overflow: auto;
    padding: 0 0.5rem 0.4rem;
  }
  .link {
    display: flex;
    gap: 0.6rem;
    width: 100%;
    text-align: left;
    padding: 0.25rem 0.5rem;
    white-space: nowrap;
    overflow: hidden;
  }
  .link strong {
    color: var(--accent);
    font-weight: 600;
  }
  .link span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  p {
    margin: 0.3rem 0.5rem;
    font-size: 0.85rem;
  }
</style>
