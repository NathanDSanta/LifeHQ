import { describe, expect, it } from "vitest";

// Windows and macOS ignore letter case in file names. An import such as
// "./workspace.svelte" (meaning workspace.svelte.ts) can then pick up
// Workspace.svelte instead, which breaks the app there but not on Linux.
const files = Object.keys(import.meta.glob(["./**/*.svelte", "./**/*.ts"]));

// "foo.svelte.ts" is imported as "foo.svelte", so it shares that name.
function importName(path: string): string {
  return path.replace(/\.svelte\.ts$/, ".svelte").toLowerCase();
}

describe("source file names", () => {
  it("differ by more than letter case", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const file of files) {
      const name = importName(file);
      const other = seen.get(name);
      if (other) clashes.push(`${other} and ${file}`);
      else seen.set(name, file);
    }
    expect(files.length).toBeGreaterThan(50);
    expect(clashes).toEqual([]);
  });
});
