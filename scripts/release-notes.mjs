// Prints the CHANGELOG.md section for one version, for the GitHub release body.
// Usage: node scripts/release-notes.mjs 0.1.0
import { readFileSync } from "node:fs";

const version = process.argv[2];
const changelog = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
const sections = changelog.split(/^## /m);
const section = sections.find((s) => s.startsWith(`[${version}]`));
console.log(section ? section.split("\n").slice(1).join("\n").trim() : `LifeHQ ${version}`);
