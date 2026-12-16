<script lang="ts">
  import { ui } from "../app/ui.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { categories } from "./settings/categories";

  const list = categories();
  const current = $derived(list.find((c) => c.id === ui.settingsCategory) ?? list[0]);
</script>

<section class="settings">
  <nav aria-label="Settings categories">
    <h1>Settings</h1>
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
        <h2 class:danger={current.danger}>{current.label}</h2>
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
    flex: 0 0 12.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    padding: 1.4rem 0.8rem;
    border-right: 1px solid var(--line);
    overflow: auto;
  }
  h1 {
    margin: 0 0 0.8rem 0.6rem;
    font-size: 1.15rem;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.6rem;
    border: none;
    text-align: left;
    color: var(--muted);
  }
  .item:hover {
    color: var(--text);
    background: var(--panel-2);
  }
  .item.on {
    color: var(--text);
    background: var(--panel-2);
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .item.danger {
    margin-top: auto;
    color: var(--danger);
  }
  .item.danger.on {
    box-shadow: inset 3px 0 0 var(--danger);
  }
  .content {
    flex: 1;
    min-width: 0;
    overflow: auto;
    padding: 1.4rem 3.5rem 2rem 2rem;
  }
  .inner {
    max-width: 46rem;
  }
  header {
    margin-bottom: 0.6rem;
  }
  h2 {
    margin: 0;
    font-size: 1.15rem;
  }
  h2.danger {
    color: var(--danger);
  }
  header p {
    margin: 0.2rem 0 0;
    font-size: 0.88rem;
  }
</style>
