import { app } from "../app/state.svelte";

const urls = new Map<string, string>();

/** A URL the page can show for a picture: web images as they are, vault pictures as blobs. */
export async function imageUrl(image: string): Promise<string | null> {
  if (/^(https?:|data:|blob:)/.test(image)) return image;
  const path = image.replace(/^\[\[|\]\]$/g, "");
  const cached = urls.get(path);
  if (cached) return cached;
  const store = app.fileStore;
  if (!store || !(await store.exists(path))) return null;
  const url = URL.createObjectURL(new Blob([(await store.readBytes(path)) as BlobPart]));
  urls.set(path, url);
  return url;
}
