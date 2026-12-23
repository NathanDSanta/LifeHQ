<script lang="ts">
  import { onDestroy } from "svelte";
  import { app } from "../../app/state.svelte";
  import { ACTIONS } from "../../keys/actions";
  import { DEFAULT_KEYS, rebind } from "../../keys/keymap";
  import { prettyKeys } from "../../keys/keyname";
  import { keys } from "../../keys/keys.svelte";
  import { contextMenu } from "../../ui/menu.svelte";
  import { notify } from "../../ui/notify.svelte";

  /** Click a shortcut, then press the new one. Backspace takes it away, Esc leaves it. */
  let recording = $state<string | null>(null);
  let query = $state("");
  const shown = $derived(
    ACTIONS.filter((a) => a.desc.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const changed = $derived(Object.keys(app.settings.keymaps).length > 0);

  onDestroy(() => (keys.recorder = null));

  function record(id: string) {
    recording = id;
    keys.recorder = (token) => {
      stop();
      if (token === "<Esc>") return;
      if (token === "<BS>") return set(id, null);
      // A plain letter would never reach your notes again.
      if (!/^<(?:[CA]-|S-F|F)/.test(token))
        return notify.show("Use Ctrl, Alt or a function key with it", "warn");
      const taken = ACTIONS.find((a) => a.id === keys.map[token] && a.id !== id);
      set(id, token);
      if (taken) notify.show(`${prettyKeys(token)} no longer does “${taken.desc}”`);
    };
  }

  function stop() {
    recording = null;
    keys.recorder = null;
  }

  function set(id: string, token: string | null) {
    void app.updateSettings({ keymaps: rebind(app.settings.keymaps, id, token) });
  }

  function menu(event: MouseEvent, id: string) {
    const standard = Object.entries(DEFAULT_KEYS).find(([, action]) => action === id)?.[0];
    contextMenu.show(event, [
      { label: "Change", icon: "keyboard", run: () => record(id) },
      ...(standard
        ? [
            {
              label: "Back to the default",
              icon: "undo-2",
              hint: prettyKeys(standard),
              run: () => set(id, standard),
            },
          ]
        : []),
      { label: "No shortcut", icon: "x", run: () => set(id, null) },
    ]);
  }
</script>

<div class="top">
  <input bind:value={query} placeholder="Find an action" aria-label="Find an action" />
  {#if changed}
    <button class="ghost" onclick={() => app.updateSettings({ keymaps: {} })}>
      Back to the defaults
    </button>
  {/if}
</div>
<ul>
  {#each shown as action (action.id)}
    <li>
      <span>{action.desc}</span>
      <button
        class="ghost"
        class:recording={recording === action.id}
        aria-label="Change the shortcut for {action.desc}"
        onclick={() => record(action.id)}
        onblur={() => recording === action.id && stop()}
        oncontextmenu={(e) => menu(e, action.id)}
      >
        {recording === action.id ? "Press the keys" : keys.hint(action.id) || "None"}
      </button>
    </li>
  {/each}
</ul>

<style>
  .top {
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
  }
  .top input {
    flex: 1;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 40px;
  }
  li button {
    margin-right: -12px;
    color: var(--muted);
  }
  .recording {
    color: var(--accent);
    background: var(--accent-bg);
  }
</style>
