<script lang="ts">
  import { noteTitle, parentOf } from "../fs/path";
  import Icon from "../ui/Icon.svelte";
  import { CONTACT_FIELDS, readContact } from "./contact";
  import { addPhoto, saveField } from "./contactStore";
  import RelationshipKnob from "./RelationshipKnob.svelte";
  import { imageUrl } from "./vaultImages";

  /** The top of a contact note: their details on the left, their photo on the right. */
  let { path, content }: { path: string; content: string } = $props();

  const contact = $derived(readContact(path, content));
  const crumbs = $derived(parentOf(path).split("/").filter(Boolean).join(" / "));
  let photoUrl = $state<string | null>(null);
  let picker = $state<HTMLInputElement>();

  $effect(() => {
    const photo = contact.photo;
    photoUrl = null;
    if (photo) void imageUrl(photo).then((url) => (photoUrl = url));
  });

  function edit(key: string, event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const fallback = key === "name" ? noteTitle(path) : "";
    if (input.value.trim() !== (contact[key as keyof typeof contact] || fallback)) {
      void saveField(path, key, input.value);
    }
  }

  /** Enter or Escape leaves the field, so the keys go back to the app. */
  function fieldKey(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === "Escape") {
      (event.currentTarget as HTMLInputElement).blur();
    }
    event.stopPropagation();
  }

  function upload(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void addPhoto(path, file);
    input.value = "";
  }
</script>

<header class="contact">
  {#if crumbs}<div class="crumbs">{crumbs}</div>{/if}
  <h1>{contact.name}</h1>
  <div class="split">
    <dl class="info">
      {#each CONTACT_FIELDS as field (field.key)}
        <dt><label for="{path}-{field.key}">{field.label}</label></dt>
        <dd>
          <input
            id="{path}-{field.key}"
            value={contact[field.key]}
            placeholder={field.placeholder}
            onchange={(e) => edit(field.key, e)}
            onkeydown={fieldKey}
          />
        </dd>
      {/each}
      <dt>Relationship</dt>
      <dd>
        <RelationshipKnob
          value={contact.relationship}
          onchange={(v) => saveField(path, "relationship", String(v))}
        />
      </dd>
    </dl>
    <button
      class="photo"
      style:background-image={photoUrl ? `url("${photoUrl}")` : null}
      title="Upload a picture"
      onclick={() => picker?.click()}
    >
      {#if !photoUrl}
        <Icon name="person" size={40} />
        <span>Upload a picture</span>
      {:else}
        <span class="change"><Icon name="plus" size={14} /> New picture</span>
      {/if}
    </button>
    <input bind:this={picker} type="file" accept="image/*" hidden onchange={upload} />
  </div>
  <div class="divider" aria-hidden="true"><Icon name="book" size={20} /></div>
</header>

<style>
  .contact {
    padding: 1rem 0 0.5rem;
  }
  .crumbs {
    font-size: 0.8rem;
    color: var(--muted);
  }
  h1 {
    margin: 0.1rem 0 1rem;
    font-size: 1.9rem;
    letter-spacing: -0.01em;
  }
  .split {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
    align-items: stretch;
  }
  .info {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 0.35rem 1rem;
    margin: 0;
  }
  dt {
    font-size: 0.82rem;
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
  dd input {
    width: 100%;
    background: transparent;
    border-color: transparent;
    padding: 0.4rem 0.55rem;
  }
  dd input:hover {
    background: var(--panel-2);
  }
  dd input:focus {
    background: var(--panel-2);
  }
  .photo {
    position: relative;
    min-height: 15rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0;
    border: 1px dashed var(--line);
    border-radius: var(--radius);
    background: var(--panel-2) center / cover no-repeat;
    color: var(--muted);
    overflow: hidden;
  }
  .photo[style] {
    border-style: solid;
  }
  .change {
    position: absolute;
    right: 0.6rem;
    bottom: 0.6rem;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.3rem 0.65rem;
    border-radius: 999px;
    font-size: 0.8rem;
    color: var(--text);
    background: color-mix(in srgb, var(--bg) 75%, transparent);
    opacity: 0;
    transition: opacity var(--quick);
  }
  .photo:hover .change {
    opacity: 1;
  }
  .divider {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin: 1.5rem 0 0.5rem;
    color: var(--accent);
  }
  .divider::before,
  .divider::after {
    content: "";
    flex: 1;
    border-top: 1px solid var(--line);
  }
  @container (max-width: 34rem) {
    .split {
      grid-template-columns: 1fr;
    }
  }
</style>
