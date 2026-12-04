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

<header
  class="banner"
  class:daily={info.day}
  style:--hue={info.hue}
  style:background-image={imageUrl ? `url("${imageUrl}")` : null}
>
  <div class="shade"></div>
  {#if info.day}
    <div class="day">
      <div class="big">{info.day.dayNumber}</div>
      <div class="when">
        <div class="weekday">{info.day.weekday}</div>
        <div class="muted">{info.day.monthYear}</div>
      </div>
      <div class="stats">
        <span>Week {info.day.week}</span>
        <span>Day {info.day.dayOfYear}</span>
        <span>{entries} {entries === 1 ? "entry" : "entries"}</span>
        <span>{openTasks} open {openTasks === 1 ? "task" : "tasks"}</span>
      </div>
      <nav>
        <button class="ghost" onclick={() => goDay(-1)} title="Previous day (<leader>dp)">
          <Icon name="prev" size={16} />
        </button>
        {#if !info.day.isToday}
          <button class="ghost" onclick={() => app.openDay(new Date())}>Today</button>
        {/if}
        <button class="ghost" onclick={() => goDay(1)} title="Next day (<leader>dn)">
          <Icon name="next" size={16} />
        </button>
      </nav>
    </div>
  {:else}
    <div class="note">
      {#if info.crumbs.length}<div class="crumbs">{info.crumbs.join(" / ")}</div>{/if}
      <h1>
        {#if info.icon}<span class="icon">{info.icon}</span>{/if}
        {info.title}
      </h1>
      <div class="chips">
        {#if info.type}<span class="chip">{info.type}</span>{/if}
        {#if openTasks}<span class="chip">{openTasks} open tasks</span>{/if}
      </div>
    </div>
  {/if}
</header>

<style>
  .banner {
    position: relative;
    min-height: 8.5rem;
    margin: 0 0 1rem;
    border-radius: var(--radius);
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    background:
      radial-gradient(circle at 15% 20%, hsl(var(--hue) 70% 60% / 0.55), transparent 55%),
      radial-gradient(circle at 85% 0%, hsl(calc(var(--hue) + 60) 70% 55% / 0.45), transparent 60%),
      linear-gradient(135deg, var(--panel-2), var(--panel));
    background-size: cover;
    background-position: center;
  }
  .shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--bg) 85%, transparent),
      transparent 70%
    );
  }
  .day,
  .note {
    position: relative;
    width: 100%;
    padding: 1rem 1.25rem;
  }
  .day {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .big {
    font-size: 3.4rem;
    font-weight: 800;
    line-height: 1;
    color: var(--text);
  }
  .weekday {
    font-size: 1.35rem;
    font-weight: 700;
  }
  .stats {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
    margin-left: auto;
  }
  .stats span,
  .chip {
    font-size: 0.78rem;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--panel) 75%, transparent);
    border: 1px solid var(--line);
  }
  nav {
    display: flex;
    gap: 0.2rem;
  }
  nav button {
    display: inline-flex;
    align-items: center;
    background: color-mix(in srgb, var(--panel) 70%, transparent);
  }
  .crumbs {
    font-size: 0.8rem;
    color: var(--muted);
  }
  h1 {
    margin: 0.15rem 0 0.4rem;
    font-size: 1.8rem;
  }
  .icon {
    margin-right: 0.3rem;
  }
  .chips {
    display: flex;
    gap: 0.4rem;
  }
</style>
