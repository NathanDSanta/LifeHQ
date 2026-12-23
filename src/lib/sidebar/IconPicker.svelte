<script lang="ts">
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { NOTE_ICON_NAMES } from "../ui/icons/catalog";
  import Popover from "../ui/Popover.svelte";
  import { noteIcons } from "./icons.svelte";
  import { filterIcons } from "./noteIcons";

  /** A small grid of icons to dress a folder or note; opened by right-clicking it. */
  let query = $state("");
  const pick = $derived(noteIcons.picking);
  const shown = $derived(filterIcons(NOTE_ICON_NAMES, query));
  const current = $derived(pick ? noteIcons.chosen[pick.path] : undefined);

  function close() {
    noteIcons.picking = null;
    query = "";
  }

  function choose(name: string | null) {
    if (pick) void noteIcons.set(pick.path, name);
    close();
  }
</script>

{#if pick}
  <Popover
    anchor={new DOMRect(pick.x, pick.y, 0, 0)}
    onclose={close}
    width={288}
    label="Choose an icon"
  >
    <!-- svelte-ignore a11y_autofocus -->
    <input
      autofocus
      bind:value={query}
      placeholder="Search icons"
      onkeydown={(e) => e.key === "Enter" && shown[0] && choose(shown[0])}
    />
    <div class="grid">
      {#each shown as name (name)}
        <button
          class="ghost icon"
          class:on={name === (current ?? pick.fallback)}
          title={name.replace(/-/g, " ")}
          onclick={() => choose(name)}
        >
          <LucideIcon {name} />
        </button>
      {:else}
        <p class="muted">No icon called that.</p>
      {/each}
    </div>
    {#if current}
      <button class="ghost reset" onclick={() => choose(null)}>Back to the default icon</button>
    {/if}
  </Popover>
{/if}

<style>
  input {
    width: 100%;
    margin-bottom: 8px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    max-height: 232px;
    overflow: auto;
  }
  .grid button.on {
    color: var(--accent);
    background: var(--accent-bg);
  }
  p {
    grid-column: 1 / -1;
    margin: 8px;
  }
  .reset {
    width: 100%;
    margin-top: 8px;
  }
</style>
