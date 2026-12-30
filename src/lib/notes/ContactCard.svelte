<script lang="ts">
  import { openExternal } from "../app/external";
  import { noteTitle } from "../fs/path";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { CONTACT_FIELDS, instagramUrl, readContact } from "./contact";
  import { saveField } from "./contactStore";
  import { isTauri } from "../fs/tauriStore";
  import { notify } from "../ui/notify.svelte";
  import { getPicture } from "./instagram";
  import RelationshipKnob from "./RelationshipKnob.svelte";

  /** A person's details, behind the grey line of their note. */
  let { path, content, onphoto }: { path: string; content: string; onphoto: () => void } = $props();

  const contact = $derived(readContact(path, content));
  const instagram = $derived(instagramUrl(contact.instagram));

  let asking = $state(false);
  async function fetchPicture() {
    asking = true;
    try {
      await getPicture(path, contact.instagram);
    } catch (error) {
      notify.show(isTauri() ? String(error) : "Only in the desktop app", "warn", 6000);
    } finally {
      asking = false;
    }
  }

  function edit(key: (typeof CONTACT_FIELDS)[number]["key"], value: string) {
    const fallback = key === "name" ? noteTitle(path) : "";
    if (value.trim() !== (contact[key] || fallback)) void saveField(path, key, value);
  }
</script>

<dl class="props">
  {#each CONTACT_FIELDS as field (field.key)}
    <dt><label for="c-{field.key}">{field.label}</label></dt>
    <dd>
      <input
        id="c-{field.key}"
        value={contact[field.key]}
        placeholder={field.placeholder}
        onchange={(e) => edit(field.key, e.currentTarget.value)}
      />
      {#if field.key === "instagram" && instagram}
        <button
          class="ghost icon"
          title="Open their Instagram"
          onclick={() => openExternal(instagram)}
        >
          <LucideIcon name="external-link" />
        </button>
      {/if}
    </dd>
  {/each}
  <dt>Closeness</dt>
  <dd class="knob">
    <RelationshipKnob
      value={contact.relationship}
      onchange={(v) => saveField(path, "relationship", String(v))}
    />
    <span class="muted small">Drag up or down</span>
  </dd>
</dl>
<div class="actions photo">
  <button class="ghost" onclick={onphoto}>
    <LucideIcon name="image-plus" />
    {contact.photo ? "Another picture" : "Add a picture"}
  </button>
  {#if instagram}
    <button class="ghost" disabled={asking} onclick={fetchPicture}>
      <LucideIcon name="download" />
      {asking ? "Asking Instagram" : "From Instagram"}
    </button>
  {/if}
</div>

<style>
  .knob {
    gap: 12px;
    padding: 8px 10px 0;
  }
  .photo {
    margin: 12px -8px 0;
  }
</style>
