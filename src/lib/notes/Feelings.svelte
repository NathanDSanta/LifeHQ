<script lang="ts">
  import { noteIndex } from "../app/noteIndex.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { grow } from "../ui/motion";
  import { saveField } from "./contactStore";
  import { feelings, feelingsUsed } from "./feelings";

  /** How a day felt, one word at a time; the words you use most are a click away. */
  let { path, content }: { path: string; content: string } = $props();

  const felt = $derived(feelings(content));
  const used = $derived(feelingsUsed(noteIndex.notes));
  const has = (word: string) => felt.words.some((w) => w.toLowerCase() === word.toLowerCase());
  const offers = $derived(
    used.filter((w) => !has(w) && w.toLowerCase().includes(draft.trim().toLowerCase())),
  );
  let draft = $state("");

  const save = (words: string[]) => saveField(path, felt.key, words);

  function add(text: string) {
    const fresh = text
      .split(",")
      .map((w) => w.trim())
      .filter((w, i, all) => w && !has(w) && all.indexOf(w) === i);
    draft = "";
    if (fresh.length) void save([...felt.words, ...fresh]);
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add(draft);
    } else if (event.key === "Backspace" && !draft && felt.words.length)
      void save(felt.words.slice(0, -1));
  }
</script>

<h3>How it felt</h3>
<div class="words">
  {#each felt.words as word (word)}
    <button
      class="on"
      title="Take it off"
      aria-label="Take off {word}"
      onclick={() => save(felt.words.filter((w) => w !== word))}
      in:grow
    >
      {word}<LucideIcon name="x" size={12} />
    </button>
  {/each}
  <input
    bind:value={draft}
    placeholder={felt.words.length ? "Another word" : "A word, then Enter"}
    aria-label="How it felt"
    onkeydown={onKey}
  />
</div>
{#if offers.length}
  <div class="words offers">
    {#each offers.slice(0, 6) as word (word)}
      <button class="ghost" onclick={() => add(word)}>{word}</button>
    {/each}
  </div>
{/if}

<style>
  h3 {
    margin-bottom: 8px;
  }
  .words {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .words button {
    height: 28px;
    min-height: 0;
    padding: 0 10px;
    gap: 6px;
    font-size: 13px;
  }
  .on {
    background: var(--accent-bg);
    color: var(--accent);
  }
  .offers {
    margin: 4px 0 0 -10px;
  }
  .offers button {
    color: var(--muted);
  }
  input {
    flex: 1;
    min-width: 128px;
    height: 28px;
    padding: 0 10px;
    font-size: 13px;
  }
</style>
