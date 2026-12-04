<script lang="ts">
  import {
    BODIES,
    BOTTOMS,
    BROWS,
    CLOTH_COLORS,
    EXTRAS,
    EYES,
    EYE_COLORS,
    FACES,
    GLASSES,
    HAIR,
    HAIR_COLORS,
    HATS,
    MOUTHS,
    NOSES,
    SHOES,
    SKIN_TONES,
    TOPS,
    randomLook,
    type AvatarLook,
  } from "../avatar/look";
  import type { PetLook } from "../pets/look";
  import Icon from "../../ui/Icon.svelte";
  import Choice from "./Choice.svelte";
  import Colors from "./Colors.svelte";
  import PetsTab from "./PetsTab.svelte";

  /** The wardrobe: dress your character and pick your pets, with a live preview in the room. */
  let {
    look,
    pets,
    usingModel,
    onLook,
    onPets,
    onClose,
  }: {
    look: AvatarLook;
    pets: PetLook[];
    /** True when a Blender character replaces the built-in one. */
    usingModel: boolean;
    onLook: (l: AvatarLook) => void;
    onPets: (p: PetLook[]) => void;
    onClose: () => void;
  } = $props();

  const TABS = ["Body", "Hair", "Face", "Outfit", "Pets"] as const;
  let tab = $state<(typeof TABS)[number]>("Body");

  const set =
    <K extends keyof AvatarLook>(key: K) =>
    (value: string) =>
      onLook({ ...look, [key]: value });
</script>

<aside class="wardrobe card" aria-label="Wardrobe">
  <header>
    <h2>Wardrobe</h2>
    <button title="Surprise me" onclick={() => onLook(randomLook())}>
      <Icon name="sparkle" size={16} /> Random
    </button>
    <button class="icon" title="Done" aria-label="Close wardrobe" onclick={onClose}>
      <Icon name="x" size={16} />
    </button>
  </header>

  <nav>
    {#each TABS as t (t)}
      <button class:on={tab === t} onclick={() => (tab = t)}>{t}</button>
    {/each}
  </nav>

  <div class="body">
    {#if usingModel && tab !== "Pets"}
      <p class="note">
        You're using your own Blender character. Pick “Built-in” under Character in Settings to wear
        these clothes.
      </p>
    {/if}
    {#if tab === "Body"}
      <Choice label="Body" options={BODIES} value={look.body} onPick={set("body")} />
      <label class="slider">
        <span>Height</span>
        <input
          type="range"
          min="0.9"
          max="1.1"
          step="0.01"
          value={look.height}
          oninput={(e) => onLook({ ...look, height: Number(e.currentTarget.value) })}
        />
      </label>
      <Colors label="Skin" palette={SKIN_TONES} value={look.skin} onPick={set("skin")} />
    {:else if tab === "Hair"}
      <Choice label="Style" options={HAIR} value={look.hair} onPick={set("hair")} />
      <Colors
        label="Colour"
        palette={HAIR_COLORS}
        value={look.hairColor}
        onPick={set("hairColor")}
      />
      <Choice label="Hat" options={HATS} value={look.hat} onPick={set("hat")} />
      <Colors
        label="Hat colour"
        palette={CLOTH_COLORS}
        value={look.hatColor}
        onPick={set("hatColor")}
      />
    {:else if tab === "Face"}
      <Choice label="Face shape" options={FACES} value={look.face} onPick={set("face")} />
      <Choice label="Eyes" options={EYES} value={look.eyes} onPick={set("eyes")} />
      <Colors
        label="Eye colour"
        palette={EYE_COLORS}
        value={look.eyeColor}
        onPick={set("eyeColor")}
      />
      <Choice label="Eyebrows" options={BROWS} value={look.brows} onPick={set("brows")} />
      <Choice label="Nose" options={NOSES} value={look.nose} onPick={set("nose")} />
      <Choice label="Mouth" options={MOUTHS} value={look.mouth} onPick={set("mouth")} />
      <Choice label="Extras" options={EXTRAS} value={look.extra} onPick={set("extra")} />
      <Choice label="Glasses" options={GLASSES} value={look.glasses} onPick={set("glasses")} />
    {:else if tab === "Outfit"}
      <Choice label="Top" options={TOPS} value={look.top} onPick={set("top")} />
      <Colors
        label="Top colour"
        palette={CLOTH_COLORS}
        value={look.topColor}
        onPick={set("topColor")}
      />
      <Choice label="Bottom" options={BOTTOMS} value={look.bottom} onPick={set("bottom")} />
      <Colors
        label="Bottom colour"
        palette={CLOTH_COLORS}
        value={look.bottomColor}
        onPick={set("bottomColor")}
      />
      <Choice label="Shoes" options={SHOES} value={look.shoes} onPick={set("shoes")} />
      <Colors
        label="Shoe colour"
        palette={CLOTH_COLORS}
        value={look.shoeColor}
        onPick={set("shoeColor")}
      />
    {:else}
      <PetsTab {pets} onChange={onPets} />
    {/if}
  </div>
</aside>

<style>
  .wardrobe {
    position: absolute;
    top: 4rem;
    right: 1rem;
    bottom: 1rem;
    width: min(360px, calc(100% - 2rem));
    display: flex;
    flex-direction: column;
    background: color-mix(in srgb, var(--panel) 92%, transparent);
    backdrop-filter: blur(10px);
    animation: slide-in var(--move);
    overflow: hidden;
  }
  @keyframes slide-in {
    from {
      transform: translateX(24px);
      opacity: 0;
    }
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.8rem 0.9rem 0.4rem;
  }
  header h2 {
    margin: 0;
    font-size: 1.1rem;
    flex: 1;
  }
  header button {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
  .icon {
    padding: 0.3rem 0.45rem;
  }
  nav {
    display: flex;
    gap: 0.25rem;
    padding: 0.3rem 0.9rem 0.6rem;
    border-bottom: 1px solid var(--line);
  }
  nav button {
    flex: 1;
    padding: 0.3rem 0.2rem;
    font-size: 0.85rem;
    background: transparent;
    border-color: transparent;
  }
  nav button.on {
    background: var(--panel-2);
    border-color: var(--line);
    color: var(--hl, var(--accent));
  }
  .body {
    flex: 1;
    overflow-y: auto;
    padding: 0.8rem 0.9rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .slider {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .slider span {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .slider input {
    accent-color: var(--hl, var(--accent));
  }
  .note {
    margin: 0;
    padding: 0.5rem 0.7rem;
    border-radius: var(--radius-sm);
    background: var(--panel-2);
    font-size: 0.85rem;
  }
</style>
