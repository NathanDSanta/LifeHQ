<script lang="ts">
  import { cmdline } from "../cmdline/cmdline.svelte";
  import Icon from "../ui/Icon.svelte";
  import FileTree from "./FileTree.svelte";
  import IconPicker from "./IconPicker.svelte";
</script>

<aside class="sidebar">
  <div class="row">
    <span class="muted">Vault</span>
    <button
      class="ghost add"
      title="New note (:enew Title)"
      onclick={() => cmdline.openEx("enew ")}
    >
      <Icon name="plus" size={14} />
    </button>
  </div>
  <div class="body"><FileTree /></div>
</aside>
<IconPicker />

<style>
  .sidebar {
    width: 16rem;
    flex: 0 0 16rem;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    min-height: 0;
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 0 0.4rem 1rem;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.8rem 0.3rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .add {
    padding: 0.2rem;
    display: inline-flex;
  }
</style>
