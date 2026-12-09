<script lang="ts">
  import {
    deleteVault,
    emptyTrash,
    resetApp,
    resetDashboard,
    resetKeymaps,
  } from "../../app/danger";
  import { app } from "../../app/state.svelte";
  import Row from "./Row.svelte";
</script>

<div class="zone">
  <Row label="Empty the trash" hint="Deleted notes wait in the vault's .trash until then.">
    <button class="danger" onclick={emptyTrash}>Empty trash</button>
  </Row>
  <Row label="Reset keymaps" hint="Drop your own key changes.">
    <button class="danger" onclick={resetKeymaps}>Reset</button>
  </Row>
  <Row label="Reset the dashboard" hint="Widgets go back to the starting layout.">
    <button class="danger" onclick={resetDashboard}>Reset</button>
  </Row>
  <Row label="Reset LifeHQ" hint="Every setting back to default. Your notes stay.">
    <button class="danger" onclick={resetApp}>Reset LifeHQ</button>
  </Row>
  <Row
    label="Delete this vault"
    hint={`Moves "${app.vaultName}" and every note in it to the trash.`}
    danger
  >
    <button class="danger solid" onclick={deleteVault}>Delete vault</button>
  </Row>
</div>

<style>
  .zone {
    border: 1px solid color-mix(in srgb, var(--danger) 55%, transparent);
    border-radius: var(--radius-sm);
    padding: 0 1rem;
  }
  button.danger {
    color: var(--danger);
    border-color: color-mix(in srgb, var(--danger) 45%, transparent);
    background: transparent;
    white-space: nowrap;
  }
  button.danger:hover {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
  }
  button.solid {
    background: var(--danger);
    color: #fff;
  }
  button.solid:hover {
    background: var(--danger);
    filter: brightness(1.08);
  }
</style>
