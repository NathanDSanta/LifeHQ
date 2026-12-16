<script lang="ts">
  import { app } from "../app/state.svelte";
  import { addDays } from "../dashboard/calendar";
  import { diaryEntries } from "../vault/diary";
  import { findTasks } from "../vault/tasks";
  import Icon from "../ui/Icon.svelte";
  import { bannerInfo } from "./banner";

  let { path, content }: { path: string; content: string } = $props();

  const info = $derived(bannerInfo(path, content));
  const entries = $derived(info.day ? diaryEntries(content).length : 0);
  const openTasks = $derived(findTasks({ path, content }).filter((t) => !t.done).length);
  let imageUrl = $state<string | null>(null);

  // A banner can be a web image or a picture inside the vault.
  $effect(() => {
    const image = info.image;
    imageUrl = null;
    if (!image) return;
    if (/^(https?:|data:)/.test(image)) imageUrl = image;
    else void loadVaultImage(image.replace(/^\[\[|\]\]$/g, ""));
  });

  async function loadVaultImage(vaultPath: string) {
    const store = app.fileStore;
    if (!store || !(await store.exists(vaultPath))) return;
    const bytes = await store.readBytes(vaultPath);
    imageUrl = URL.createObjectURL(new Blob([bytes as BlobPart]));
  }

  function goDay(step: number) {
    if (info.day) void app.openDay(addDays(info.day.date, step));
  }
</script>

<header class="banner">
  {#if imageUrl}<div class="cover" style:background-image={`url("${imageUrl}")`}></div>{/if}
  {#if info.day}
    <div class="row">
      <div class="big">{info.day.dayNumber}</div>
      <div class="when">
        <h1>{info.day.weekday}</h1>
        <div class="muted">{info.day.monthYear}</div>
      </div>
      <nav>
        <button class="ghost round" onclick={() => goDay(-1)} title="Previous day (<leader>dp)">
          <Icon name="prev" size={14} />
        </button>
        {#if !info.day.isToday}
          <button class="ghost today" onclick={() => app.openDay(new Date())}>Today</button>
        {/if}
        <button class="ghost round" onclick={() => goDay(1)} title="Next day (<leader>dn)">
          <Icon name="next" size={14} />
        </button>
      </nav>
    </div>
    <div class="meta">
      <span>Week {info.day.week}</span>
      <span>Day {info.day.dayOfYear}</span>
      <span>{entries} {entries === 1 ? "entry" : "entries"}</span>
      <span>{openTasks} open {openTasks === 1 ? "task" : "tasks"}</span>
    </div>
  {:else}
    {#if info.crumbs.length}<div class="meta">{info.crumbs.join(" / ")}</div>{/if}
    <h1>
      {#if info.icon}<span class="emoji">{info.icon}</span>
      {:else if info.typeIcon}<span class="type"><Icon name={info.typeIcon} size={22} /></span>{/if}
      {info.title}
    </h1>
    {#if info.type || openTasks}
      <div class="meta">
        {#if info.type}<span>{info.type}</span>{/if}
        {#if openTasks}<span>{openTasks} open {openTasks === 1 ? "task" : "tasks"}</span>{/if}
      </div>
    {/if}
  {/if}
</header>

<style>
  .banner {
    padding: 1rem 0 0.9rem;
    margin-bottom: 0.75rem;
    border-bottom: 1px solid var(--line);
  }
  .cover {
    height: 9rem;
    margin-bottom: 1rem;
    border-radius: var(--radius);
    background-size: cover;
    background-position: center;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .big {
    font-size: 3rem;
    font-weight: 700;
    line-height: 1;
    color: var(--accent);
    font-variant-numeric: tabular-nums;
  }
  .when {
    flex: 1;
  }
  h1 {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.1rem 0;
    font-size: 1.7rem;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .type {
    display: inline-flex;
    color: var(--accent);
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.9rem;
    margin-top: 0.35rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  nav {
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }
  .round {
    display: inline-flex;
    padding: 0.45rem;
    border-radius: 999px;
    color: var(--muted);
  }
  .round:hover {
    color: var(--text);
    background: var(--panel-2);
  }
  .today {
    font-size: 0.8rem;
    border-radius: 999px;
  }
</style>
