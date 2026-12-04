/**
 * Builds the character kit in public/character from two open asset packs:
 *
 *   node build.mjs --dcl <decentraland avatar-assets>/assets/base-avatars \
 *                  --ual1 <UAL1.glb> --ual2 <UAL2.glb> [--seasonal <decentraland avatar-assets>/assets]
 *                  [--out ../../public/character]
 *
 * - Bodies, clothes, hair and face pictures: Decentraland avatar-assets (Apache-2.0).
 * - Animations: Quaternius Universal Animation Library 1 and 2 (CC0), retargeted
 *   onto the Decentraland skeleton.
 *
 * Every GLB loses its textures; textures are saved once each as WebP in tex/ and
 * the catalog says which texture goes on which material. Clothes that share a
 * mesh and only differ in colour become one style with several colours.
 *
 * seasons.json says which season each garment suits, and which items of the
 * Christmas and Halloween collections are added when --seasonal is given.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { meshopt, prune, quantize } from "@gltf-transform/functions";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { bakeClips } from "./anims.mjs";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .reduce(
      (acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc),
      [],
    ),
);
const DCL = args.dcl;
const OUT = resolve(args.out ?? "../../public/character");
if (!DCL || !args.ual1 || !args.ual2) {
  console.error("usage: node build.mjs --dcl <base-avatars> --ual1 <UAL1.glb> --ual2 <UAL2.glb>");
  process.exit(1);
}

/** Decentraland category → our slot. Missing categories are skipped. */
const SLOTS = {
  hair: "hair",
  facial_hair: "beard",
  upper_body: "top",
  lower_body: "bottom",
  feet: "shoes",
  eyewear: "glasses",
  tiara: "hat",
  hat: "hat",
  helmet: "hat",
  earring: "earrings",
};
const SEASONS = JSON.parse(readFileSync(new URL("./seasons.json", import.meta.url), "utf8"));
const FACE = { eyes: "eyes", eyebrows: "brows", mouth: "mouth" };
/** Body regions each slot hides, unless the item says otherwise (removesDefaultHiding). */
const HIDES = { top: ["uBody", "Hands"], bottom: ["lBody"], shoes: ["Feet"] };
const BODIES = { female: "BaseFemale", male: "BaseMale" };

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const textures = new Map(); // content hash → file name
const catalog = { bodies: {}, slots: {}, face: {}, credits: "CREDITS.md" };

for (const dir of ["", "tex", "parts", "thumbs", "anims"])
  mkdirSync(join(OUT, dir), { recursive: true });

const hash = (buf) => createHash("sha1").update(buf).digest("hex").slice(0, 12);
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const label = (asset) => asset.i18n?.en ?? asset.name;

/** The folders of a category's items: the base ones, then the seasonal extras. */
function itemDirs(category) {
  const base = existsSync(join(DCL, category))
    ? readdirSync(join(DCL, category))
        .sort()
        .map((item) => ({ dir: join(DCL, category, item) }))
    : [];
  if (!args.seasonal) return base;
  const extras = Object.entries(SEASONS.extras).flatMap(([season, paths]) =>
    paths
      .filter((p) => p.split("/")[1] === category)
      .map((p) => ({ dir: join(args.seasonal, p), season })),
  );
  return [...base, ...extras];
}

/** The seasons a garment suits: the one its collection was made for, or those listed by name. */
function seasonsOf(name, season) {
  if (season) return [season];
  return Object.keys(SEASONS.base).filter((s) => SEASONS.base[s].includes(name));
}

/** What a garment covers besides its own place: body regions to hide and slots it takes over. */
function covers(asset, slot) {
  const keep = (asset.removesDefaultHiding ?? []).map((k) => k.toLowerCase());
  const taken = (asset.hides ?? []).map((c) => SLOTS[c]).filter((s) => s && s !== slot);
  const regions = [slot, ...taken].flatMap((s) => HIDES[s] ?? []);
  return {
    hides: [...new Set(regions)].filter((r) => !keep.includes(r.toLowerCase())),
    replaces: [...new Set(taken)],
  };
}

/** Saves an image once (as WebP, at most `size` px) and returns its file name. */
async function saveTexture(image, size = 512) {
  const key = hash(image);
  if (!textures.has(key)) {
    const name = `tex/${key}.webp`;
    await sharp(image)
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, alphaQuality: 90 })
      .toFile(join(OUT, name));
    textures.set(key, name);
  }
  return textures.get(key);
}

/** Reads a GLB, drops helper meshes, textures and animations, and returns it with its textures listed per material. */
async function strip(path) {
  const doc = await io.read(path);
  const root = doc.getRoot();
  for (const node of root.listNodes())
    if (node.getMesh()?.getName() === "Icosphere" || node.getName() === "Icosphere") node.dispose();
  for (const anim of root.listAnimations()) anim.dispose();
  const materials = [];
  for (const mat of root.listMaterials()) {
    const tex = mat.getBaseColorTexture();
    materials.push({
      name: mat.getName(),
      tex: tex ? await saveTexture(Buffer.from(tex.getImage())) : null,
    });
    mat.setBaseColorTexture(null);
  }
  for (const tex of root.listTextures()) tex.dispose();
  await doc.transform(prune({ keepAttributes: true }));
  const used = new Set(
    root.listMeshes().flatMap((m) => m.listPrimitives().map((p) => p.getMaterial()?.getName())),
  );
  return { doc, materials: materials.filter((m) => used.has(m.name)) };
}

/** A fingerprint of a model's shape, so colour variants of the same garment group together. */
function shapeKey(doc) {
  const h = createHash("sha1");
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives())
      h.update(Buffer.from(prim.getAttribute("POSITION").getArray().buffer));
  return h.digest("hex").slice(0, 12);
}

async function writeGlb(doc, name) {
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  writeFileSync(join(OUT, name), await io.writeBinary(doc));
  return name;
}

async function thumb(dir) {
  const file = join(dir, "thumbnail.png");
  if (!existsSync(file)) return null;
  const name = `thumbs/${hash(readFileSync(file))}.webp`;
  await sharp(file)
    .resize(128, 128, { fit: "inside" })
    .webp({ quality: 80 })
    .toFile(join(OUT, name));
  return name;
}

/** The model an item uses on each body, e.g. { female: "F_Hair.glb", male: "M_Hair.glb" }. */
function modelsFor(asset) {
  const out = {};
  for (const [body, dcl] of Object.entries(BODIES)) {
    const entry = asset.main.find((m) => m.type.split("/").pop() === dcl);
    if (entry) out[body] = entry.model;
  }
  return out;
}

async function buildBodies() {
  for (const [body, dcl] of Object.entries(BODIES)) {
    const dir = join(DCL, "body_shape", dcl);
    const { doc, materials } = await strip(join(dir, `${dcl}.glb`));
    catalog.bodies[body] = { glb: await writeGlb(doc, `parts/body-${body}.glb`), materials };
  }
}

async function buildSlot(category, slot, styles) {
  for (const { dir, season } of itemDirs(category)) {
    const asset = readJson(join(dir, "asset.json"));
    const models = modelsFor(asset);
    if (!models.female || !models.male) continue;
    const parts = {};
    for (const [body, file] of Object.entries(models)) parts[body] = await strip(join(dir, file));
    const key = shapeKey(parts.female.doc) + shapeKey(parts.male.doc);
    const variant = {
      id: asset.name,
      name: label(asset),
      thumb: await thumb(dir),
      tex: {
        female: parts.female.materials.map((m) => m.tex),
        male: parts.male.materials.map((m) => m.tex),
      },
    };
    let style = styles.get(key);
    if (!style) {
      style = {
        id: asset.name,
        name: label(asset),
        ...covers(asset, slot),
        seasons: [],
        glb: {},
        materials: {},
        variants: [],
      };
      for (const body of Object.keys(parts)) {
        style.glb[body] = await writeGlb(parts[body].doc, `parts/${slot}-${style.id}-${body}.glb`);
        style.materials[body] = parts[body].materials.map((m) => m.name);
      }
      styles.set(key, style);
    }
    style.variants.push(variant);
    style.seasons = [...new Set([...style.seasons, ...seasonsOf(variant.name, season)])];
  }
}

async function buildFace(category, part) {
  const list = [];
  for (const item of readdirSync(join(DCL, category)).sort()) {
    const dir = join(DCL, category, item);
    const asset = readJson(join(dir, "asset.json"));
    const file = asset.main[0].model;
    list.push({
      id: asset.name,
      name: label(asset),
      tex: await saveTexture(readFileSync(join(dir, file)), 256),
      thumb: await thumb(dir),
    });
  }
  catalog.face[part] = list;
}

await buildBodies();
const slots = {};
for (const [category, slot] of Object.entries(SLOTS))
  await buildSlot(category, slot, (slots[slot] ??= new Map()));
for (const [slot, styles] of Object.entries(slots)) {
  catalog.slots[slot] = [...styles.values()];
  const items = catalog.slots[slot].reduce((n, s) => n + s.variants.length, 0);
  console.log(`${slot}: ${styles.size} styles, ${items} items`);
}
for (const [category, part] of Object.entries(FACE)) await buildFace(category, part);
for (const body of Object.keys(BODIES)) {
  const clips = await bakeClips(join(OUT, catalog.bodies[body].glb), args.ual1, args.ual2);
  writeFileSync(join(OUT, `anims/${body}.json`), JSON.stringify(clips));
  catalog.bodies[body].anims = `anims/${body}.json`;
}
writeFileSync(join(OUT, "catalog.json"), JSON.stringify(catalog, null, 1));
console.log(`textures: ${textures.size}`);
