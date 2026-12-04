<script lang="ts">
  import { onMount, untrack } from "svelte";
  import Icon from "../../ui/Icon.svelte";
  import { loadCatalog, type Catalog } from "../avatar/kit";
  import { BODIES, DEFAULT_LOOK, type AvatarLook } from "../avatar/look";
  import { randomLook } from "../avatar/random";
  import { PRESETS } from "../avatar/presets";
  import { SPECIES, STYLES, type PetLook } from "../pets/look";
  import LookPanel from "./LookPanel.svelte";
  import PetPanel from "./PetPanel.svelte";
  import { SECTIONS, type View } from "./sections";
  import { POSES, Studio, type StudioPose } from "./studio";
  import { EXPRESSIONS, type Expression } from "../avatar/face";
  import Tile from "./Tile.svelte";

  /**
   * The character creator: a big turnable preview in the middle, pages on the
   * left and the options of the open page on the right, shown as pictures.
   * Changes are tried on a copy and only saved when you press Done.
   */
  let {
    look,
    pets,
    usingModel,
    onSave,
    onClose,
  }: {
    look: AvatarLook;
    pets: PetLook[];
    /** True when a Blender character replaces the built-in one. */
    usingModel: boolean;
    onSave: (look: AvatarLook, pets: PetLook[]) => void;
    onClose: () => void;
  } = $props();

  type Draft = { look: AvatarLook; pets: PetLook[] };

  const PAGES = [
    { id: "presets", label: "Presets", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
    ...SECTIONS,
    { id: "pets", label: "Pets", icon: "" },
  ];

  // The creator works on its own copy, taken once when it opens.
  let draft = $state<Draft>(untrack(() => clone({ look, pets })));
  let history = $state<Draft[]>([]);
  let page = $state("presets");
  let pose = $state<StudioPose>("idle");
  let expression = $state<Expression | null>(null);
  let petIndex = $state(0);
  let thumbs = $state<Record<string, string>>({});
  let kit = $state<Catalog | null>(null);
  let stage = $state<HTMLElement>();
  let studio: Studio | null = null;

  const section = $derived(SECTIONS.find((s) => s.id === page));

  onMount(() => {
    loadCatalog().then((c) => (kit = c));
    studio = new Studio(stage!);
    showSubject();
    return () => studio?.dispose();
  });

  function clone(d: Draft): Draft {
    return JSON.parse(JSON.stringify(d));
  }

  /** Remembers the current state for Undo. */
  function record() {
    const now = JSON.stringify(draft);
    if (JSON.stringify(history.at(-1)) !== now) history = [...history.slice(-40), JSON.parse(now)];
  }

  function changeLook(patch: Partial<AvatarLook>, remember = true) {
    if (remember) record();
    draft.look = { ...draft.look, ...patch };
  }

  function changePets(next: PetLook[]) {
    record();
    draft.pets = next;
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    history = history.slice(0, -1);
    draft = last;
  }

  function openPage(id: string) {
    page = id;
    studio?.thumbs.clearQueue();
    showSubject();
    view = SECTIONS.find((s) => s.id === id)?.view ?? "full";
  }

  let view: View = "full";
  function focus(next: View) {
    view = next;
    studio?.focus(next);
  }

  // Rebuild the preview at most once a frame, so dragging a slider stays smooth.
  // The camera only re-aims when the page or the subject changes, not on every tweak.
  let queued = 0;
  let aimedAt = "";
  function showSubject() {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => {
      if (!studio) return;
      const pet = page === "pets" ? draft.pets[petIndex] : undefined;
      if (pet) studio.showPet($state.snapshot(pet));
      else studio.showAvatar($state.snapshot(draft.look));
      const aim = pet ? `pet${petIndex}` : `${page}:${view}`;
      if (aim !== aimedAt) studio.focus(view);
      aimedAt = aim;
    });
  }

  $effect(() => {
    JSON.stringify(draft);
    void petIndex;
    showSubject();
  });

  $effect(() => studio?.setPose(pose));
  // Expressions are tried on the face page only; elsewhere the face follows the pose.
  $effect(() => studio?.setExpression(page === "face" ? expression : null));

  // Ask for pictures of every option on the open page, drawn on the current look.
  let thumbTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    const current = $state.snapshot(draft.look);
    const open = page;
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(() => requestThumbs(open, current), 250);
  });

  function requestThumbs(open: string, current: AvatarLook) {
    const thumbnails = studio?.thumbs;
    if (!studio || !thumbnails) return;
    const s = studio;
    const done = (slot: string) => (url: string) => (thumbs[slot] = url);
    thumbnails.clearQueue();
    if (open === "presets")
      for (const p of PRESETS)
        thumbnails.request(`preset:${p.name}`, () => s.avatarShot(p.look, "full"), done(p.name));
    if (open === "pets")
      for (const species of SPECIES)
        for (const style of STYLES[species]) {
          const pet = { species, style: style.id, size: 0.5, collar: "none" };
          thumbnails.request(
            `pet:${species}:${style.id}`,
            () => s.petShot(pet),
            done(`${species}:${style.id}`),
          );
        }
    if (open === "body")
      for (const body of BODIES) {
        const variant = { ...current, body };
        thumbnails.request(
          JSON.stringify(variant),
          () => s.avatarShot(variant, "full"),
          done(`body:${body}`),
        );
      }
  }

  function save() {
    onSave($state.snapshot(draft.look), $state.snapshot(draft.pets));
    onClose();
  }
</script>

<div class="creator" role="dialog" aria-label="Character creator">
  <nav class="rail">
    {#each PAGES as p (p.id)}
      <button class:on={page === p.id} onclick={() => openPage(p.id)} title={p.label}>
        {#if p.icon}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.icon} /></svg>
        {:else}
          <Icon name="pet" size={22} />
        {/if}
        <span>{p.label}</span>
      </button>
    {/each}
  </nav>

  <div class="stage">
    <div class="view" bind:this={stage}></div>
    <header>
      <h2>{page === "pets" ? "Your pets" : "Create your character"}</h2>
      {#if usingModel && page !== "pets"}
        <p class="note">
          You're using your own Blender character in the room. Pick “Built-in” under Character in
          Settings to use this one.
        </p>
      {/if}
    </header>
    <div class="turn">
      <button title="Turn left" aria-label="Turn left" onclick={() => studio?.spin(-0.6)}>‹</button>
      <span class="muted">drag to turn · scroll to zoom</span>
      <button title="Turn right" aria-label="Turn right" onclick={() => studio?.spin(0.6)}>
        ›
      </button>
    </div>
    {#if page === "face"}
      <div class="moods" aria-label="Try an expression">
        {#each EXPRESSIONS as e (e)}
          <button
            class:on={(expression ?? "neutral") === e}
            onclick={() => (expression = e === "neutral" ? null : e)}
          >
            {e[0].toUpperCase() + e.slice(1)}
          </button>
        {/each}
      </div>
    {/if}
    <div class="poses">
      {#each POSES as p (p)}
        <button class:on={pose === p} onclick={() => (pose = p)}>
          {p[0].toUpperCase() + p.slice(1)}
        </button>
      {/each}
    </div>
  </div>

  <aside class="panel">
    <h2>{PAGES.find((p) => p.id === page)?.label}</h2>
    <div class="scroll">
      {#if page === "presets"}
        <p class="muted hint">Start from a ready-made look, then make it yours.</p>
        <div class="tiles">
          {#each PRESETS as p (p.name)}
            <Tile
              label={p.name}
              image={thumbs[p.name]}
              on={false}
              onclick={() => changeLook(p.look)}
            />
          {/each}
        </div>
      {:else if page === "pets"}
        <PetPanel
          pets={draft.pets}
          selected={petIndex}
          {thumbs}
          onPets={changePets}
          onSelect={(i) => (petIndex = i)}
          onRecord={record}
        />
      {:else if section}
        <LookPanel
          {section}
          look={draft.look}
          {kit}
          {thumbs}
          onChange={(patch) => changeLook(patch, false)}
          onRecord={record}
          onFocus={focus}
        />
      {/if}
    </div>
    <footer>
      <button
        title="Random look"
        disabled={!kit}
        onclick={() => kit && changeLook(randomLook(kit))}
      >
        <Icon name="sparkle" size={15} /> Random
      </button>
      <button disabled={!history.length} onclick={undo}>Undo</button>
      <button onclick={() => changeLook(DEFAULT_LOOK)}>Reset</button>
      <span class="grow"></span>
      <button onclick={onClose}>Cancel</button>
      <button class="primary" onclick={save}>Done</button>
    </footer>
  </aside>
</div>

<style>
  .creator {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: grid;
    grid-template-columns: 84px 1fr minmax(320px, 420px);
    background:
      radial-gradient(
        ellipse at 45% 45%,
        color-mix(in srgb, var(--hl, var(--accent)) 26%, transparent),
        transparent 62%
      ),
      linear-gradient(170deg, #1b1f42, #090b1a);
    animation: open var(--move);
  }
  @keyframes open {
    from {
      opacity: 0;
      transform: scale(1.02);
    }
  }
  .rail {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem 0.5rem;
    background: rgb(8 9 24 / 0.55);
    border-right: 1px solid var(--line);
    overflow-y: auto;
  }
  .rail button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 0.55rem 0.2rem;
    font-size: 0.7rem;
    background: transparent;
    border-color: transparent;
    color: var(--muted);
  }
  .rail button svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .rail button:hover {
    color: var(--text);
  }
  .rail button.on {
    color: var(--hl, var(--accent));
    background: color-mix(in srgb, var(--hl, var(--accent)) 14%, transparent);
    border-color: color-mix(in srgb, var(--hl, var(--accent)) 40%, transparent);
  }
  .stage {
    position: relative;
    min-width: 0;
  }
  .view {
    position: absolute;
    inset: 0;
  }
  .view :global(canvas) {
    width: 100%;
    height: 100%;
    display: block;
    cursor: grab;
  }
  .view :global(canvas:active) {
    cursor: grabbing;
  }
  header {
    position: absolute;
    top: 1rem;
    left: 1.2rem;
    right: 1.2rem;
    pointer-events: none;
  }
  h2 {
    margin: 0;
    font-size: 1.15rem;
    letter-spacing: 0.02em;
  }
  .note {
    margin: 0.5rem 0 0;
    max-width: 26rem;
    padding: 0.5rem 0.7rem;
    border-radius: var(--radius-sm);
    background: rgb(8 9 24 / 0.7);
    font-size: 0.82rem;
  }
  .turn,
  .poses {
    position: absolute;
    left: 50%;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .turn {
    bottom: 4.2rem;
    font-size: 0.75rem;
  }
  .turn button {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    font-size: 1.2rem;
    line-height: 1;
    padding: 0;
  }
  .poses {
    bottom: 1.1rem;
    padding: 0.3rem;
    border-radius: 999px;
    background: rgb(8 9 24 / 0.6);
    backdrop-filter: blur(6px);
  }
  .moods {
    position: absolute;
    left: 1rem;
    top: 50%;
    translate: 0 -50%;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.3rem;
    border-radius: 14px;
    background: rgb(8 9 24 / 0.6);
    backdrop-filter: blur(6px);
  }
  .moods button,
  .poses button {
    border-radius: 999px;
    padding: 0.3rem 0.85rem;
    font-size: 0.82rem;
    background: transparent;
    border-color: transparent;
  }
  .moods button.on,
  .poses button.on {
    background: var(--hl, var(--accent));
    color: #fff;
  }
  .panel {
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: color-mix(in srgb, var(--panel) 88%, transparent);
    backdrop-filter: blur(12px);
    border-left: 1px solid var(--line);
  }
  .panel > h2 {
    padding: 1rem 1.1rem 0.6rem;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.3rem 1.1rem 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }
  .hint {
    margin: 0;
    font-size: 0.85rem;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 0.55rem;
  }
  footer {
    display: flex;
    gap: 0.4rem;
    align-items: center;
    padding: 0.75rem 1.1rem;
    border-top: 1px solid var(--line);
  }
  footer button {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.35rem 0.6rem;
    font-size: 0.82rem;
  }
  footer .primary {
    background: var(--hl, var(--accent));
    border-color: var(--hl, var(--accent));
    color: #fff;
    padding-inline: 0.9rem;
  }
  .grow {
    flex: 1;
  }
  @media (max-width: 860px) {
    .creator {
      grid-template-columns: 64px 1fr 280px;
    }
    .rail button span {
      display: none;
    }
  }
</style>
