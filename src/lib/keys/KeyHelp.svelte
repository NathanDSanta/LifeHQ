<script lang="ts">
  import { ui } from "../app/ui.svelte";
  import { ACTIONS } from "./actions";
  import { keys } from "./keys.svelte";

  /** Every shortcut on one page, by what it's for. */
  const GROUPS: [string, RegExp][] = [
    ["Find and add", /^(palette|quickadd|note|diary|contact|place|project)\./],
    ["Go to", /^(view|nav|graph)\./],
    ["In a note", /^(flash|file|task)\./],
    ["Tabs and panes", /^(tab|pane|sidebar)\./],
    ["Other", /^(music|theme)\./],
  ];
  const groups = GROUPS.map(([title, test]) => ({
    title,
    rows: ACTIONS.filter((a) => test.test(a.id))
      .map((a) => ({ desc: a.desc, keys: keys.hint(a.id) }))
      .filter((r) => r.keys),
  })).filter((g) => g.rows.length);
</script>

<div class="help">
  <h1>Keyboard shortcuts</h1>
  <div class="columns">
    {#each groups as group (group.title)}
      <section>
        <h3>{group.title}</h3>
        <dl>
          {#each group.rows as row (row.desc)}
            <dt>{row.desc}</dt>
            <dd><kbd>{row.keys}</kbd></dd>
          {/each}
        </dl>
      </section>
    {/each}
  </div>
  <p class="muted small">
    Any of them can change in <button class="link" onclick={() => ui.openSettings("keys")}>
      Settings
    </button>. In a note, <kbd>[[</kbd> links another note, <kbd>Ctrl+B</kbd> makes bold and
    <kbd>Ctrl+I</kbd> italic.
  </p>
</div>

<style>
  .help {
    height: 100%;
    overflow: auto;
    padding: 32px;
  }
  .columns {
    columns: 2;
    column-gap: 48px;
    margin: 24px 0;
  }
  section {
    break-inside: avoid;
    margin-bottom: 24px;
  }
  dl {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 8px 16px;
    margin: 8px 0 0;
  }
  dd {
    margin: 0;
  }
  @media (max-width: 760px) {
    .columns {
      columns: 1;
    }
  }
</style>
