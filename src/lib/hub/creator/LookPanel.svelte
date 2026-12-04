<script lang="ts">
  import { optionLabel, type AvatarLook } from "../avatar/look";
  import type { Section, View } from "./sections";
  import Swatches from "./Swatches.svelte";
  import Tile from "./Tile.svelte";

  /** The option groups of one creator page: picture tiles, colour dots and sliders. */
  let {
    section,
    look,
    thumbs,
    onChange,
    onRecord,
    onFocus,
  }: {
    section: Section;
    look: AvatarLook;
    /** Pictures by "field:option". */
    thumbs: Record<string, string>;
    onChange: (patch: Partial<AvatarLook>) => void;
    /** Called before a slider drag, so Undo goes back to before it. */
    onRecord: () => void;
    onFocus: (view: View) => void;
  } = $props();
</script>

{#each section.groups as group (group.label + group.kind)}
  <section class="group">
    <h3>{group.label}</h3>
    {#if group.kind === "tiles"}
      <div class="tiles">
        {#each group.options as option (option)}
          <Tile
            label={optionLabel(option)}
            image={thumbs[`${group.field}:${option}`]}
            on={look[group.field] === option}
            onclick={() => {
              onRecord();
              onChange({ [group.field]: option });
              onFocus(group.view);
            }}
          />
        {/each}
      </div>
    {:else if group.kind === "colors"}
      <Swatches
        palette={group.palette}
        value={look[group.field]}
        onPick={(c) => {
          onRecord();
          onChange({ [group.field]: c });
        }}
      />
    {:else}
      {#each group.fields as s (s.field)}
        <label class="slider">
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={look[s.field]}
            onpointerdown={onRecord}
            onkeydown={onRecord}
            oninput={(e) => onChange({ [s.field]: Number(e.currentTarget.value) })}
          />
          <span class="ends"><span>{s.low}</span><span>{s.high}</span></span>
        </label>
      {/each}
    {/if}
  </section>
{/each}

<style>
  .group {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  h3 {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 0.5rem;
  }
  .slider {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  .slider input {
    accent-color: var(--hl, var(--accent));
    width: 100%;
  }
  .ends {
    display: flex;
    justify-content: space-between;
    font-size: 0.75rem;
    color: var(--muted);
  }
</style>
