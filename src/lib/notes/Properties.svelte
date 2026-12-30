<script lang="ts">
  import { app } from "../app/state.svelte";
  import { parseNote } from "../vault/frontmatter";
  import ContactCard from "./ContactCard.svelte";
  import { saveField } from "./contactStore";
  import DayCard from "./DayCard.svelte";
  import { unquote } from "./fields";
  import type { NoteKind } from "./kind";
  import PlaceCard from "./PlaceCard.svelte";
  import ProjectCard from "./ProjectCard.svelte";
  import RepoCard from "./RepoCard.svelte";

  /** Everything behind a note's grey line, by what kind of note it is. */
  let {
    path,
    content,
    kind,
    onphoto,
  }: { path: string; content: string; kind: NoteKind; onphoto: () => void } = $props();

  const fields = $derived(Object.entries(parseNote(content).fields));
  let name = $state("");

  function add(event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value.trim();
    if (!value || !/^[\w-]+$/.test(name)) return;
    void saveField(path, name, value);
    name = "";
  }
</script>

{#if kind === "day"}<DayCard {path} {content} />
{:else if kind === "person"}<ContactCard {path} {content} {onphoto} />
{:else if kind === "place"}<PlaceCard {path} {content} />
{:else if kind === "project"}<ProjectCard {path} {content} />
{:else if kind === "repo"}<RepoCard {path} {content} />
{:else if kind === "hobbies"}
  <p class="muted">Each heading is a hobby, and the planner gives it its weekly time.</p>
  <button class="link open" onclick={() => app.go("hobbies")}>Edit them as cards</button>
{:else}
  <dl class="props">
    {#each fields as [key, value] (key)}
      <dt><label for="p-{key}">{key.replace(/[_-]/g, " ")}</label></dt>
      <dd>
        <input
          id="p-{key}"
          value={unquote(value)}
          title="Empty it to remove it"
          onchange={(e) => saveField(path, key, e.currentTarget.value)}
        />
      </dd>
    {/each}
    <dt>
      <input class="new" bind:value={name} placeholder="New property" aria-label="Its name" />
    </dt>
    <dd>
      <input
        value=""
        placeholder="Value"
        aria-label="Its value"
        disabled={!/^[\w-]+$/.test(name)}
        onchange={add}
      />
    </dd>
  </dl>
{/if}

<style>
  .open {
    margin-top: 8px;
  }
  .new {
    width: 112px;
    margin-left: -10px;
    background: transparent;
  }
</style>
