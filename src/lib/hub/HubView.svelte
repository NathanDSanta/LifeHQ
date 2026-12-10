<script lang="ts">
  import { onMount } from "svelte";
  import { app, type ViewId } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { music } from "../music/player.svelte";
  import { HubEngine } from "./engine";
  import { buildRoom, themeById, type RoomChoice } from "./rooms";
  import Decorate from "./rooms/Decorate.svelte";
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
  import { daylight, guessElevation, sunElevation, type Daylight } from "./sky/daylight";
  import { fetchWeather, type Place, type Weather } from "./sky/weather";
  import { remoteMusic } from "./window/remote.svelte";
  import { EVENTS, send } from "./window/bridge";
  import Icon from "../ui/Icon.svelte";
  import GraphicsPanel from "./render/GraphicsPanel.svelte";
  import {
    DEFAULT_GRAPHICS,
    loadGraphics,
    onGraphicsChanged,
    saveGraphics,
    type HubGraphics,
  } from "./render/graphics";
  import { duringGame, loadGame, onGameChanged } from "./render/game";

  /** True in the hub's own window: the app (and the music player) live in the main window. */
  let { standalone = false }: { standalone?: boolean } = $props();

  const VIEWS: ViewId[] = ["dashboard", "diary", "notes", "tasks", "music", "settings"];
  // svelte-ignore state_referenced_locally
  const player = standalone ? remoteMusic : music;

  let container = $state<HTMLElement>();
  // Raw state: the effects below re-run (rebuild the room, dress everyone) when the engine is remade.
  let engine = $state.raw<HubEngine | null>(null);
  let graphics = $state<HubGraphics>({ ...DEFAULT_GRAPHICS });
  /** A game is running (the desktop app watches for one). */
  let game = $state(false);
  /** What the hub draws with now, after the game guard. */
  const drawing = $derived(duringGame(graphics, game));
  let tuning = $state(false);
  let fps = $state(0);
  /** The last picture, shown while hub graphics are off. */
  let still = $state<string | null>(null);
  let light: Daylight | null = null;
  let mode = $state<ControlMode>("player");
  let hover = $state<string | null>(null);
  let using = $state<Interactable | null>(null);
  let dressing = $state(false);
  let decorating = $state(false);

  const theme = $derived(themeById(app.settings.room.theme));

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

  function startEngine() {
    still = null;
    dressedAs = petsAs = "";
    engine = new HubEngine(
      container!,
      {
        onInteract: (item) => (using = item),
        onModeChange: (m) => (mode = m),
        onHover: (label) => (hover = label),
        onFrame: (t) => player.tick(t),
        onBack: () => (using ? close() : dressing ? (dressing = false) : engine?.standUp()),
        musicLevel: () => player.level,
      },
      drawing.graphics,
    );
    if (light) engine.setDaylight(light);
  }

  /** Graphics off: keep the last picture on screen and give the GPU back. */
  function stopEngine() {
    if (!engine) return;
    still = engine.snapshot();
    engine.dispose();
    engine = null;
  }

  function applyGraphics(next: HubGraphics) {
    graphics = next;
    if (next.gpu === "off") stopEngine();
    else if (!engine) startEngine();
  }

  // New settings, or a game starting or ending: draw accordingly.
  $effect(() => {
    if (!engine) return;
    engine.setGraphics(drawing.graphics);
    engine.hold(drawing.hold);
  });

  onMount(() => {
    let stopListening = () => {};
    let stopGame = () => {};
    let gone = false;
    (async () => {
      [graphics, game] = await Promise.all([loadGraphics(), loadGame()]);
      if (gone) return;
      if (graphics.gpu !== "off") startEngine();
      stopListening = await onGraphicsChanged(applyGraphics);
      stopGame = await onGameChanged((running) => (game = running));
    })();
    // The frame rate shown on the graphics button.
    const timer = setInterval(() => (fps = engine?.fps ?? 0), 1000);
    return () => {
      gone = true;
      clearInterval(timer);
      stopListening();
      stopGame();
      engine?.dispose();
    };
  });

  // Rebuild the room when its theme or furniture changes; the newest build wins.
  let building = 0;
  $effect(() => {
    const target = engine;
    const choice = $state.snapshot(app.settings.room);
    if (!target) return;
    const ticket = ++building;
    buildRoom(choice).then((room) => {
      if (ticket !== building || target !== engine) return;
      target.setRoom(room);
      hover = null;
    });
  });

  $effect(() => {
    engine?.stage.setTint(theme.light);
    engine?.invalidate();
  });

  function saveRoom(room: RoomChoice) {
    app.updateSettings({ room });
  }

  // Dress the character and pets from settings.
  let dressedAs = "";
  $effect(() => {
    const key = JSON.stringify(app.settings.avatar);
    if (!engine || key === dressedAs) return;
    dressedAs = key;
    dressCharacter(engine.crew, $state.snapshot(app.settings));
    engine.invalidate();
  });

  let petsAs = "";
  $effect(() => {
    const key = JSON.stringify(app.settings.pets);
    if (!engine || key === petsAs) return;
    petsAs = key;
    dressPets(engine.crew, $state.snapshot(app.settings));
    engine.invalidate();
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
  /** 0 by day, 1 at night: dims what is behind the room. */
  let night = $state(0);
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
    light = daylight(elevation, weather?.sky ?? "clear");
    night = 1 - light.day;
    engine?.setDaylight(light);
  }

  // Things to do on a seat.
  let canLie = $state(false);
  let seatPose = $state<SeatPose>("sit");
  $effect(() => {
    if (mode !== "seated" || !engine) return;
    canLie = engine.character.canLie;
    seatPose = engine.character.pose;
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

  const GPU_LABEL: Record<HubGraphics["gpu"], string> = {
    full: "Full",
    eco: "Eco",
    processor: "Processor",
    off: "Off",
  };

  function setGraphics(next: HubGraphics) {
    saveGraphics(next).catch(() => {});
    // The desktop app tells every window; the browser preview tells this page.
  }

  const MODE_LABEL: Record<ControlMode, string> = {
    player: "You're in control",
    roaming: "Roaming on its own",
    seated: "Sitting",
  };
</script>

<div class="hub" style:--hl={theme.accent} style:--backdrop={theme.backdrop} style:--night={night}>
  <div class="canvas" bind:this={container}></div>
  {#if still}<img class="still" src={still} alt="" />{/if}

  <div class="hud top-left">
    <span class="pill {mode}"><i></i>{MODE_LABEL[mode]}</span>
    <button onclick={() => engine?.toggleRoaming()}>
      {mode === "roaming" ? "Take control" : "Let it roam"}
    </button>
  </div>

  {#if mode === "seated" && !using}
    <div class="hud seat-bar">
      {#each SEAT_POSES as p (p.id)}
        {#if (p.id !== "lie" || canLie) && (p.id !== "play" || app.settings.pets.length)}
          <button class:on={seatPose === p.id} onclick={() => pose(p.id)}>{p.label}</button>
        {/if}
      {/each}
      <button onclick={() => engine?.standUp()}>Stand up</button>
    </div>
  {/if}

  <div class="hud top-right">
    <button
      class:on={tuning}
      onclick={() => ((tuning = !tuning), (decorating = false))}
      title="Graphics"
    >
      <Icon name="monitor" size={16} />
      {GPU_LABEL[graphics.gpu]}{#if drawing.hold}<span class="fps">
          · paused for a game
        </span>{:else if graphics.gpu !== "off"}<span class="fps">· {fps} fps</span>{/if}
    </button>
    <button
      class:on={decorating}
      onclick={() => ((decorating = !decorating), (tuning = false))}
      title="Room and furniture"
    >
      <Icon name="hub" size={16} /> Room
    </button>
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

  {#if graphics.gpu === "off"}
    <div class="off-card">
      <strong>Hub graphics are off</strong>
      <span class="muted">The graphics card is free. The room is a still picture.</span>
      <div>
        <button onclick={() => setGraphics({ ...graphics, gpu: "eco" })}>Turn on (Eco)</button>
      </div>
    </div>
  {/if}

  {#if tuning && !dressing && !using}
    <GraphicsPanel
      {graphics}
      {fps}
      {game}
      onChange={setGraphics}
      onClose={() => (tuning = false)}
    />
  {/if}

  {#if decorating && !dressing && !using && !tuning}
    <Decorate room={app.settings.room} onChange={saveRoom} onClose={() => (decorating = false)} />
  {/if}

  {#if dressing}
    <Creator
      look={$state.snapshot(app.settings.avatar)}
      pets={$state.snapshot(app.settings.pets)}
      onSave={saveLook}
      onClose={() => (dressing = false)}
    />
  {/if}

  {#if using && using.action !== "seat" && app.fileStore}
    {@const action = using.action}
    <FurniturePopup
      {action}
      label={using.label}
      accent={theme.accent}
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
    background: var(--backdrop);
  }
  .hub::before {
    content: "";
    position: absolute;
    inset: 0;
    background: rgb(9 11 32 / calc(var(--night) * 0.72));
  }
  .canvas {
    position: absolute;
    inset: 0;
  }
  .canvas :global(canvas),
  .still {
    width: 100%;
    height: 100%;
    display: block;
  }
  .still {
    position: absolute;
    inset: 0;
    filter: saturate(0.6) brightness(0.85);
  }
  .fps {
    opacity: 0.6;
    font-variant-numeric: tabular-nums;
  }
  .off-card {
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 1rem 1.2rem;
    border-radius: 14px;
    border: 1px solid var(--line);
    background: rgb(14 16 34 / 0.88);
    backdrop-filter: blur(12px);
    text-align: center;
  }
  .hud {
    position: absolute;
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .hud button {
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
