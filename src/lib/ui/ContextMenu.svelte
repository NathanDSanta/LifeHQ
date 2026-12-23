<script lang="ts">
  import { tick } from "svelte";
  import { fade } from "svelte/transition";
  import LucideIcon from "./icons/LucideIcon.svelte";
  import { contextMenu, type MenuItem } from "./menu.svelte";

  let box = $state<HTMLElement>();
  let selected = $state(-1);
  let pos = $state({ x: 0, y: 0, origin: "0 0" });

  const menu = $derived(contextMenu.current);
  const items = $derived((menu?.entries ?? []).filter((e): e is MenuItem => e !== "-"));

  // Open where the pointer is, but keep the whole menu on screen.
  $effect(() => {
    if (!menu) return;
    selected = -1;
    pos = { x: menu.x, y: menu.y, origin: "0 0" };
    void tick().then(() => {
      if (!box) return;
      const { offsetWidth: width, offsetHeight: height } = box;
      const x = Math.max(4, Math.min(menu.x, window.innerWidth - width - 4));
      const y = Math.max(4, Math.min(menu.y, window.innerHeight - height - 4));
      // It grows out of the click, wherever the menu had to go to fit.
      pos = { x, y, origin: `${menu.x - x}px ${menu.y - y}px` };
      box.focus();
    });
  });

  function run(item: MenuItem) {
    contextMenu.close();
    void item.run();
  }

  /** The arrows move, Enter runs, Esc closes. */
  function onKey(event: KeyboardEvent) {
    if (!menu) return;
    event.stopPropagation();
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      selected = (selected + step + items.length) % items.length;
    } else if (event.key === "Enter" && items[selected]) {
      event.preventDefault();
      run(items[selected]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      contextMenu.close();
    }
  }
</script>

<svelte:window onkeydowncapture={onKey} onblur={() => contextMenu.close()} />

{#if menu}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div
    class="backdrop"
    onclick={() => contextMenu.close()}
    oncontextmenu={(e) => (e.preventDefault(), contextMenu.close())}
  ></div>
  <div
    class="menu float"
    role="menu"
    tabindex="-1"
    bind:this={box}
    style:left="{pos.x}px"
    style:top="{pos.y}px"
    style:transform-origin={pos.origin}
    out:fade={{ duration: 90 }}
  >
    {#each menu.entries as entry, i (i)}
      {#if entry === "-"}
        <hr />
      {:else}
        {@const index = items.indexOf(entry)}
        <button
          class="ghost item"
          class:danger={entry.danger}
          class:sel={index === selected}
          role="menuitem"
          onmouseenter={() => (selected = index)}
          onclick={() => run(entry)}
        >
          <span class="icon">
            {#if entry.icon}<LucideIcon name={entry.icon} size={16} />{/if}
          </span>
          <span class="label">{entry.label}</span>
          {#if entry.hint}<span class="hint">{entry.hint}</span>{/if}
        </button>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
  }
  .menu {
    position: fixed;
    z-index: 61;
    min-width: 208px;
    max-width: 320px;
    padding: 6px;
    border-radius: 12px;
    animation: open 180ms var(--ease);
  }
  .menu:focus {
    outline: none;
  }
  @keyframes open {
    from {
      opacity: 0;
      transform: scale(0.92);
    }
  }
  .item {
    display: flex;
    width: 100%;
    height: 32px;
    padding: 0 10px;
    gap: 10px;
    border-radius: 7px;
    color: var(--text);
    transition: none;
  }
  .item.sel,
  .item.sel:hover {
    background: var(--panel-2);
  }
  .icon {
    display: inline-flex;
    width: 16px;
    color: var(--muted);
  }
  .label {
    flex: 1;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hint {
    color: var(--muted);
    font-size: 12px;
  }
  .danger,
  .danger .icon {
    color: var(--danger);
  }
  hr {
    border: none;
    border-top: 1px solid var(--line);
    margin: 6px 10px;
  }
</style>
