// Checks that the 2D app never loads Three.js: the 3D hub must stay in chunks of its own.
// Run after `vite build --manifest` (npm run check:bundle does both).
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
// Class names that only exist inside Three.js; minifiers keep them in error messages.
const THREE_MARKERS = ["WebGLRenderer", "BufferGeometry"];

/** Every chunk the given entry loads up front (static imports only). */
function staticClosure(key, seen = new Set()) {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const next of manifest[key]?.imports ?? []) staticClosure(next, seen);
  return seen;
}

const offenders = [];
for (const key of staticClosure("src/App.svelte")) {
  const code = readFileSync(`dist/${manifest[key].file}`, "utf8");
  if (THREE_MARKERS.some((m) => code.includes(m))) offenders.push(manifest[key].file);
}

if (offenders.length) {
  console.error(`The 2D app loads Three.js through: ${offenders.join(", ")}`);
  console.error(
    "Import hub code lazily (import()) or move plain data out of modules that use three.",
  );
  process.exit(1);
}
console.log("2D app chunks contain no Three.js.");
