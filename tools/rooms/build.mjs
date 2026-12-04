/**
 * Builds the room furniture in public/rooms from open asset packs (all CC0):
 *
 *   node build.mjs --kenney <kenney>/3d --kaykit <KayKit Furniture Bits>/Assets/gltf
 *
 * models.json lists which models are taken from which pack. Each one becomes a
 * small .glb named <pack>-<model>.glb with its texture shrunk and saved as WebP.
 */
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .reduce(
      (acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc),
      [],
    ),
);
if (!args.kenney || !args.kaykit) {
  console.error("usage: node build.mjs --kenney <kenney/3d> --kaykit <kaykit gltf folder>");
  process.exit(1);
}
const OUT = resolve(args.out ?? "../../public/rooms");
const PACKS = JSON.parse(readFileSync(new URL("./models.json", import.meta.url), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function source(pack, name) {
  const [root, ...rest] = pack.dir.split("/");
  return join(
    root === "kaykit" ? args.kaykit : args.kenney,
    ...rest,
    `${name}.${pack.ext ?? "glb"}`,
  );
}

async function convert(prefix, pack, name) {
  const doc = await io.read(source(pack, name));
  await doc.transform(
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [256, 256] }),
  );
  const file = join(OUT, `${prefix}-${name}.glb`);
  await io.write(file, doc);
  return statSync(file).size;
}

mkdirSync(OUT, { recursive: true });
let total = 0;
let count = 0;
for (const [prefix, pack] of Object.entries(PACKS)) {
  for (const name of pack.models) {
    total += await convert(prefix, pack, name);
    count++;
  }
}
console.log(`${count} models, ${(total / 1024 / 1024).toFixed(1)} MB in ${OUT}`);
