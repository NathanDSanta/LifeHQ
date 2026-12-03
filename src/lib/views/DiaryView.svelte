<script lang="ts">
  import { app } from "../app/state.svelte";
  import { isoDate } from "../vault/daily";
  import NoteEditor from "../ui/NoteEditor.svelte";
  import Icon from "../ui/Icon.svelte";

  let day = $state(new Date());
  let path = $state<string | null>(null);

  // A diary link (from search or the hub) opens that day; otherwise today.
  $effect(() => {
    const match = app.openNote?.match(/(\d{4})-(\d{2})-(\d{2})\.md$/);
    if (match) day = new Date(+match[1], +match[2] - 1, +match[3]);
  });

  $effect(() => {
    const d = day;
    app.vault?.openDaily(d).then((p) => (path = p));
  });

  function shift(days: number) {
    const next = new Date(day);
    next.setDate(day.getDate() + days);
    day = next;
  }

  const title = $derived(
    day.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );
</script>

<section class="diary">
  <header>
    <button class="ghost" onclick={() => shift(-1)} aria-label="Previous day">
      <Icon name="prev" />
    </button>
    <h1>{title}</h1>
    <button class="ghost" onclick={() => shift(1)} aria-label="Next day">
      <Icon name="next" />
    </button>
    {#if isoDate(day) !== isoDate(new Date())}
      <button onclick={() => (day = new Date())}>Today</button>
    {/if}
  </header>
  {#if path}
    {#key path}<NoteEditor {path} />{/key}
  {/if}
</section>

<style>
  .diary {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 1.5rem 2rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    max-width: 46rem;
    margin: 0 auto;
    width: 100%;
  }
  h1 {
    font-size: 1.4rem;
    font-weight: 600;
    margin: 0 auto 0 0.25rem;
  }
</style>
