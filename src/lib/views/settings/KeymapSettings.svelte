<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { ACTIONS } from "../../keys/actions";
  import { normalizeToken, parseSequence } from "../../keys/keyname";
  import {
    DEFAULT_CTRL,
    DEFAULT_LEADER,
    DEFAULT_VIM_GLOBAL,
    mergeMaps,
    type KeyMap,
  } from "../../keys/keymap";

  type Table = "leader" | "ctrl";

  /** Leader maps only matter in vim mode; Ctrl shortcuts are the global keys in vim mode. */
  const defaults = $derived<Record<Table, KeyMap>>({
    leader: DEFAULT_LEADER,
    ctrl: app.settings.vimMode ? DEFAULT_VIM_GLOBAL : DEFAULT_CTRL,
  });
  const tables = $derived<Table[]>(app.settings.vimMode ? ["leader", "ctrl"] : ["ctrl"]);

  /** Every key bound to the action in a table. */
  function keysFor(table: Table, action: string): string {
    const map = mergeMaps(defaults[table], app.settings.keymaps[table]);
    return Object.entries(map)
      .filter(([, a]) => a === action)
      .map(([k]) => k)
      .join(", ");
  }

  /** Saves what you typed: unbinds the old keys, binds the new ones. */
  function rebind(table: Table, action: string, value: string) {
    const overrides: KeyMap = { ...app.settings.keymaps[table] };
    const current = mergeMaps(defaults[table], overrides);
    for (const [k, a] of Object.entries(current)) if (a === action) overrides[k] = "";
    for (const raw of value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)) {
      overrides[parseSequence(raw).map(normalizeToken).join("")] = action;
    }
    app.updateSettings({ keymaps: { ...app.settings.keymaps, [table]: overrides } });
  }
</script>

<p class="muted">
  Neovim style (<code>&lt;leader&gt;ff</code>, <code>&lt;C-p&gt;</code>), commas for several, empty
  to unmap.
</p>
<table>
  <thead>
    <tr>
      <th>Action</th>
      {#each tables as t (t)}<th>
          {t === "leader" ? "Leader" : app.settings.vimMode ? "Global" : "Shortcut"}
        </th>{/each}
    </tr>
  </thead>
  <tbody>
    {#each ACTIONS as action (action.id)}
      <tr>
        <td title={action.id}>{action.desc}</td>
        {#each tables as t (t)}
          <td>
            <input
              value={keysFor(t, action.id)}
              placeholder="—"
              spellcheck="false"
              onchange={(e) => rebind(t, action.id, e.currentTarget.value)}
            />
          </td>
        {/each}
      </tr>
    {/each}
  </tbody>
</table>

<style>
  p {
    margin: 0 0 0.6rem;
    font-size: 0.85rem;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
  }
  th {
    text-align: left;
    color: var(--muted);
    font-weight: 500;
    padding: 0.2rem 0.3rem;
  }
  td {
    padding: 0.15rem 0.3rem;
  }
  td input {
    width: 100%;
    font-family: var(--mono);
    font-size: 0.82rem;
    padding: 0.25rem 0.45rem;
  }
  code {
    background: var(--panel-2);
    padding: 0.1rem 0.4rem;
    border-radius: 6px;
  }
</style>
