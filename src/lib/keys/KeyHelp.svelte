<script lang="ts">
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { describe } from "./actions";
  import { keys } from "./keys.svelte";
  import { prettyKeys } from "./keyname";

  /** Keys of the editor's Vim that LifeHQ adds or changes. */
  const VIM_KEYS: [string, string][] = [
    ["s", "Flash jump: type letters, then a label"],
    ["S", "Flash to a heading, list item or paragraph"],
    ["/", "Search in the note, with flash labels"],
    ["n / N", "Next / previous match, centred"],
    [":", "Command line"],
    ["Space", "Leader (this cheatsheet's maps)"],
    ["gt / gT", "Next / previous tab"],
    ["Ctrl+W h j k l", "Move between windows"],
    ["Ctrl+W v / s", "Split right / below"],
    ["Ctrl+D / Ctrl+U", "Half page down / up, centred"],
    ["Ctrl+T", "Stamp the time in the diary"],
  ];

  const sections = $derived.by(() => {
    const leader = Object.entries(keys.leaderMap).map(([k, a]) => [prettyKeys(k), describe(a)]);
    const ctrl = Object.entries(keys.ctrlMap).map(([k, a]) => [prettyKeys(k), describe(a)]);
    const list = [{ title: app.settings.vimMode ? "Global keys" : "Shortcuts", rows: ctrl }];
    if (app.settings.vimMode) {
      list.unshift({ title: "Leader", rows: leader }, { title: "In a note", rows: VIM_KEYS });
    }
    return list;
  });
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && ui.helpOpen && (ui.helpOpen = false)} />

{#if ui.helpOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={() => (ui.helpOpen = false)}></div>
  <div class="help card" role="dialog" aria-label="Keymaps">
    <header>
      <h2>Keymaps</h2>
      <span class="muted">Change them in Settings, or with :map &lt;leader&gt;x action.id</span>
    </header>
    <div class="cols">
      {#each sections as section (section.title)}
        <section>
          <h3>{section.title}</h3>
          {#each section.rows as [key, label] (key + label)}
            <div class="row"><kbd>{key}</kbd><span>{label}</span></div>
          {/each}
        </section>
      {/each}
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 46;
    background: rgb(0 0 0 / 0.35);
  }
  .help {
    position: fixed;
    z-index: 47;
    top: 8vh;
    left: 50%;
    transform: translateX(-50%);
    width: min(64rem, 94vw);
    max-height: 84vh;
    overflow: auto;
    padding: 1rem 1.3rem;
  }
  header {
    display: flex;
    align-items: baseline;
    gap: 1rem;
  }
  h2 {
    margin: 0 0 0.6rem;
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
    gap: 1.2rem;
  }
  h3 {
    margin: 0.3rem 0;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
  }
  .row {
    display: flex;
    gap: 0.7rem;
    font-size: 0.86rem;
    padding: 0.12rem 0;
  }
  kbd {
    flex: 0 0 7.5rem;
    font-family: var(--mono);
    color: var(--accent);
  }
</style>
