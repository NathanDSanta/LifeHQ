/**
 * Builds the pets in public/pets from two open asset packs (both CC0):
 *
 *   node pets.mjs --vuena <Vuena low poly animals>/GLB --kenney <kenney>/3d
 *
 * pets.json lists the animals and the animations that are kept. The Vuena
 * animals lose their far-away copy (LOD1); every texture is shrunk to WebP.
 */
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, resample, textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .reduce(
      (acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc),
      [],
    ),
);
if (!args.vuena || !args.kenney) {
  console.error("usage: node pets.mjs --vuena <vuena GLB folder> --kenney <kenney/3d>");
  process.exit(1);
}
const OUT = resolve(args.out ?? "../../public/pets");
const PETS = JSON.parse(readFileSync(new URL("./pets.json", import.meta.url), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** Drops the far-away copies and the animations the app never plays. */
function trim(doc) {
  const root = doc.getRoot();
  for (const node of root.listNodes()) if (/_LOD1$/.test(node.getName())) node.dispose();
  for (const clip of root.listAnimations())
    if (!PETS.clips.includes(clip.getName())) clip.dispose();
}

async function convert(source, name, size) {
  const doc = await io.read(source);
  trim(doc);
  await doc.transform(
    resample(),
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [size, size] }),
  );
  const file = join(OUT, `${name}.glb`);
  await io.write(file, doc);
  return statSync(file).size;
}

mkdirSync(OUT, { recursive: true });
let total = 0;
for (const name of PETS.vuena)
  total += await convert(join(args.vuena, `animal_${name}.glb`), name, 512);
for (const name of PETS.cube)
  total += await convert(join(args.kenney, "cube-pets", `animal-${name}.glb`), name, 256);
console.log(
  `${PETS.vuena.length + PETS.cube.length} pets, ${(total / 1024).toFixed(0)} KB in ${OUT}`,
);
