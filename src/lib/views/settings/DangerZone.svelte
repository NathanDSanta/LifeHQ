<script lang="ts">
  import {
    deleteServerBackups,
    deleteVault,
    emptyTrash,
    leaveSync,
    resetApp,
    resetDashboard,
    resetKeymaps,
  } from "../../app/danger";
  import { sync } from "../../sync/sync.svelte";
  import { app } from "../../app/state.svelte";
  import Row from "./Row.svelte";

  function refresh(_node: HTMLElement) {
    void sync.refresh();
  }
</script>

<!-- Loads the sync overview so the sync rows know whether to show. -->
<div class="zone" use:refresh>
  <Row label="Empty the trash" hint="Deleted notes wait in the vault's .trash until then.">
    <button class="danger" onclick={emptyTrash}>Empty trash</button>
  </Row>
  <Row label="Reset keymaps" hint="Drop your own key changes.">
    <button class="danger" onclick={resetKeymaps}>Reset</button>
  </Row>
  <Row label="Reset the dashboard" hint="Widgets go back to the starting layout.">
    <button class="danger" onclick={resetDashboard}>Reset</button>
  </Row>
  {#if sync.overview?.paired}
    <Row label="Leave the sync group" hint="This computer stops syncing; notes stay everywhere.">
      <button class="danger" onclick={leaveSync}>Leave</button>
    </Row>
  {/if}
  {#if sync.overview?.serverUrl}
    <Row label="Delete server backups" hint="Every backup of this vault on the server.">
      <button class="danger" onclick={deleteServerBackups}>Delete</button>
    </Row>
  {/if}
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
