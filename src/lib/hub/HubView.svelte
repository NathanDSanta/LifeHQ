<script lang="ts">
  import { onMount } from "svelte";
  import { app, type ViewId } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { music } from "../music/player.svelte";
  import { HubEngine } from "./engine";
  import { BUILTIN_MAPS, type MapDef } from "./maps";
  import { SKINS, skinById } from "./skins";
  import { customMap, listModels } from "./assets";
  import { dressCharacter, dressPets } from "./dress";
  import type { AvatarLook } from "./avatar/look";
  import type { PetLook } from "./pets/look";
  import Creator from "./creator/Creator.svelte";
  import type { ConsoleContext } from "./console/programs";
  import FurniturePopup from "./popups/FurniturePopup.svelte";
  import { panelsFor, type FurnitureAction, type PanelId } from "./popups/panels";
  import { pictureUrl } from "./popups/gallery";
  import type { SeatPose } from "./character";
  import type { ControlMode } from "./controlMode";
  import type { Interactable } from "./tags";
  import { daylight, guessElevation, sunElevation } from "./sky/daylight";
  import { fetchWeather, type Place, type Weather } from "./sky/weather";
  import { remoteMusic } from "./window/remote.svelte";
  import { EVENTS, send } from "./window/bridge";
  import Icon from "../ui/Icon.svelte";

  /** True in the hub's own window: the app (and the music player) live in the main window. */
  let { standalone = false }: { standalone?: boolean } = $props();

  const VIEWS: ViewId[] = ["dashboard", "diary", "notes", "tasks", "music", "settings"];
  // svelte-ignore state_referenced_locally
  const player = standalone ? remoteMusic : music;

  let container = $state<HTMLElement>();
  let engine: HubEngine | null = null;
  let mode = $state<ControlMode>("player");
  let hover = $state<string | null>(null);
  let using = $state<Interactable | null>(null);
  let maps = $state<MapDef[]>(BUILTIN_MAPS);
  let dressing = $state(false);

  const skin = $derived(skinById(app.settings.hubSkin));

  const ctx: ConsoleContext = {
    get vault() {
      return app.vault!;
    },
    openInApp(target) {
      close();
      if (standalone) return send(EVENTS.open, target);
      if (VIEWS.includes(target as ViewId)) app.go(target as ViewId);
      else app.open(target);
      app.updateSettings({ mode: "normal" });
    },
    music: player,
  };

  /** Leaves the hub: back to the app (in its own window, the app comes to the front). */
  function toApp() {
    if (standalone) send(EVENTS.open, "");
    else app.updateSettings({ mode: "normal" });
  }

  onMount(() => {
    engine = new HubEngine(container!, {
      onInteract: (item) => (using = item),
      onModeChange: (m) => (mode = m),
      onHover: (label) => (hover = label),
      onFrame: (t) => player.tick(t),
      onBack: () => (using ? close() : dressing ? (dressing = false) : engine?.standUp()),
      musicLevel: () => player.level,
    });
    loadCustomMaps();
    return () => engine?.dispose();
  });

  async function loadCustomMaps() {
    const store = app.fileStore;
    if (!store) return;
    const names = await listModels(store, "maps");
    maps = [...BUILTIN_MAPS, ...names.map((n) => customMap(store, n))];
  }

  // Rebuild the room when the chosen map changes.
  $effect(() => {
    const id = app.settings.hubMap;
    const def = maps.find((m) => m.id === id) ?? BUILTIN_MAPS[0];
    Promise.resolve(def.build()).then((room) => {
      engine?.setRoom(room);
      hover = null;
    });
  });

  $effect(() => {
    engine?.stage.setTint(skin.light);
  });

  // Dress the character and pets from settings (built-in looks or Blender models).
  let dressedAs = "";
  $effect(() => {
    const { hubCharacter, avatar } = app.settings;
    const key = hubCharacter + JSON.stringify(avatar);
    if (!engine || key === dressedAs) return;
    dressedAs = key;
    dressCharacter(engine.crew, $state.snapshot(app.settings), app.fileStore);
  });

  let petsAs = "";
  $effect(() => {
    const { pet, pets } = app.settings;
    const key = pet + JSON.stringify(pets);
    if (!engine || key === petsAs) return;
    petsAs = key;
    dressPets(engine.crew, $state.snapshot(app.settings), app.fileStore);
  });

  $effect(() => {
    if (!engine) return;
    engine.paused = using !== null || dressing;
    // The creator covers the room, so don't spend time drawing it.
    engine.hidden = dressing;
  });

  function saveLook(avatar: AvatarLook, pets: PetLook[]) {
    app.updateSettings({ avatar, pets });
  }

  function close() {
    using = null;
    if (standalone) send(EVENTS.vaultChanged);
    else noteIndex.reload();
  }

  function choosePanels(action: FurnitureAction, panels: PanelId[]) {
    app.updateSettings({ hubPanels: { ...app.settings.hubPanels, [action]: panels } });
  }

  // Pictures pinned to the picture board.
  $effect(() => {
    const paths = $state.snapshot(app.settings.boardPictures);
    const store = app.fileStore;
    if (!engine || !store) return;
    Promise.all(paths.map((p) => pictureUrl(store, p).catch(() => null))).then((urls) =>
      engine?.setPictures(urls.filter((u): u is string => !!u)),
    );
  });

  // Daylight and weather, refreshed every minute.
  let weather = $state<Weather | null>(null);
  $effect(() => {
    const place = $state.snapshot(app.settings.place);
    const update = () => void updateSky(place);
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  });

  async function updateSky(place: Place | null) {
    const now = new Date();
    weather = place ? await fetchWeather(place) : null;
    const elevation = place ? sunElevation(now, place.lat, place.lon) : guessElevation(now);
    engine?.setDaylight(daylight(elevation, weather?.sky ?? "clear"));
  }

  // Things to do on a seat.
  let canLie = $state(false);
  let seatPose = $state<SeatPose>("sit");
  $effect(() => {
    if (mode !== "seated" || !engine) return;
    canLie = engine.character.canLie;
    seatPose = canLie && /bed/i.test(hover ?? "") ? "lie" : "sit";
  });

  function pose(next: SeatPose) {
    seatPose = next;
    engine?.setSeatPose(next);
  }

  const SEAT_POSES: { id: SeatPose; label: string }[] = [
    { id: "sit", label: "Sit" },
    { id: "lie", label: "Lie down" },
    { id: "read", label: "Read a book" },
    { id: "play", label: "Play with your pet" },
  ];

  const MODE_LABEL: Record<ControlMode, string> = {
    player: "You're in control",
    roaming: "Roaming on its own",
    seated: "Sitting",
  };
</script>

<div class="hub" style:--hl={skin.consoleAccent}>
  <div class="canvas" bind:this={container}></div>

  <div class="hud top-left">
    <span class="pill {mode}"><i></i>{MODE_LABEL[mode]}</span>
    <button onclick={() => engine?.toggleRoaming()}>
      {mode === "roaming" ? "Take control" : "Let it roam"}
    </button>
  </div>

  {#if mode === "seated" && !using}
    <div class="hud seat-bar">
      {#each SEAT_POSES as p (p.id)}
        {#if (p.id !== "lie" || canLie) && (p.id !== "play" || app.settings.pets.length || app.settings.pet !== "builtin")}
          <button class:on={seatPose === p.id} onclick={() => pose(p.id)}>{p.label}</button>
        {/if}
      {/each}
      <button onclick={() => engine?.standUp()}>Stand up</button>
    </div>
  {/if}

  <div class="hud top-right">
    <select
      value={app.settings.hubMap}
      onchange={(e) => app.updateSettings({ hubMap: e.currentTarget.value })}
      aria-label="Room"
    >
      {#each maps as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
    </select>
    <select
      value={app.settings.hubSkin}
      onchange={(e) => app.updateSettings({ hubSkin: e.currentTarget.value })}
      aria-label="Skin"
    >
      {#each SKINS as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
    </select>
    <button class:on={dressing} onclick={() => (dressing = !dressing)} title="Character and pets">
      <Icon name="pet" size={16} /> Character
    </button>
    <button class="primary" onclick={toApp}>
      <Icon name="dashboard" size={16} />
      {standalone ? "Open LifeHQ" : "Normal mode"}
    </button>
  </div>

  {#if hover && !using}<div class="tooltip">{hover}</div>{/if}

  <div class="hud bottom-left muted">
    Click to walk · click yourself to wave · WASD or stick to move · E / A to use · Esc / B to leave
    · scroll to zoom
  </div>

  {#if dressing}
    <Creator
      look={$state.snapshot(app.settings.avatar)}
      pets={$state.snapshot(app.settings.pets)}
      usingModel={app.settings.hubCharacter !== "builtin"}
      onSave={saveLook}
      onClose={() => (dressing = false)}
    />
  {/if}

  {#if using && using.action !== "seat" && app.fileStore}
    {@const action = using.action}
    <FurniturePopup
      {action}
      label={using.label}
      {skin}
      {ctx}
      panels={panelsFor(action, app.settings.hubPanels)}
      store={app.fileStore}
      pictures={app.settings.boardPictures}
      place={app.settings.place}
      {weather}
      onPanels={(panels) => choosePanels(action, panels)}
      onPictures={(paths) => app.updateSettings({ boardPictures: paths })}
      onPlace={(place) => app.updateSettings({ place })}
      onClose={close}
    />
  {/if}
</div>

<style>
  .hub {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background:
      radial-gradient(
        circle at 50% 40%,
        color-mix(in srgb, var(--hl) 22%, transparent),
        transparent 60%
      ),
      linear-gradient(160deg, #1a1d3a, #0b0d1e);
  }
  .canvas {
    position: absolute;
    inset: 0;
  }
  .canvas :global(canvas) {
    width: 100%;
    height: 100%;
    display: block;
  }
  .hud {
    position: absolute;
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .hud button,
  .hud select {
    backdrop-filter: blur(6px);
    background: rgb(20 22 45 / 0.7);
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
  }
  .hud button.on {
    border-color: var(--hl);
    color: var(--hl);
  }
  .hud button.primary {
    background: var(--hl);
    border-color: var(--hl);
  }
  .top-left {
    top: 1rem;
    left: 1rem;
  }
  .seat-bar {
    left: 50%;
    bottom: 2.6rem;
    translate: -50% 0;
    padding: 0.3rem;
    border-radius: 999px;
    background: rgb(20 22 45 / 0.7);
    backdrop-filter: blur(6px);
  }
  .seat-bar button {
    border-radius: 999px;
    background: transparent;
    border-color: transparent;
  }
  .seat-bar button.on {
    background: var(--hl);
    color: #fff;
  }
  .top-right {
    top: 1rem;
    right: 1rem;
  }
  .bottom-left {
    bottom: 0.8rem;
    left: 1rem;
    font-size: 0.8rem;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.35rem 0.75rem;
    border-radius: 999px;
    background: rgb(20 22 45 / 0.7);
    font-size: 0.85rem;
  }
  .pill i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #4fd1c5;
    transition: background var(--quick);
  }
  .pill.roaming i {
    background: #ffb347;
    animation: pulse 1.6s infinite;
  }
  .pill.seated i {
    background: #8b7bff;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  .tooltip {
    position: absolute;
    top: 4.2rem;
    left: 50%;
    translate: -50% 0;
    padding: 0.35rem 0.8rem;
    border-radius: 8px;
    background: rgb(10 12 30 / 0.85);
    border: 1px solid var(--hl);
    font-family: var(--mono);
    font-size: 0.85rem;
  }
</style>
