<script lang="ts">
  import { ui } from "../app/ui.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { categories } from "./settings/categories";

  const list = categories();
  const current = $derived(list.find((c) => c.id === ui.settingsCategory) ?? list[0]);
</script>

<section class="settings">
  <nav aria-label="Settings categories">
    {#each list as category (category.id)}
      <button
        class="ghost item"
        class:on={category.id === current.id}
        class:danger={category.danger}
        onclick={() => (ui.settingsCategory = category.id)}
      >
        <LucideIcon name={category.icon} size={16} />
        {category.label}
      </button>
    {/each}
  </nav>
  <div class="content">
    <div class="inner">
      <header>
        <h1 class:danger={current.danger}>{current.label}</h1>
        <p class="muted">{current.blurb}</p>
      </header>
      {#key current.id}<current.component />{/key}
    </div>
  </div>
</section>

<style>
  .settings {
    display: flex;
    height: 100%;
    min-height: 0;
  }
  nav {
    flex: 0 0 200px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 24px 12px 16px;
    background: var(--deep);
    overflow: auto;
  }
  .item {
    justify-content: flex-start;
    padding: 0 10px;
    gap: 10px;
  }
  .item.on {
    color: var(--text);
    background: var(--panel-2);
  }
  .item.danger {
    margin-top: auto;
    color: var(--danger);
  }
  .content {
    flex: 1;
    min-width: 0;
    overflow: auto;
    padding: 28px 56px 40px 40px;
  }
  header {
    margin-bottom: 20px;
  }
</style>
