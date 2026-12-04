import type { Vault } from "./vault";
import { clockTime } from "./daily";

/** Adds a time-stamped entry to today's diary note, as Ctrl+T then typing would. */
export async function addDiaryEntry(vault: Vault, text: string, now = new Date()): Promise<string> {
  const path = await vault.openDaily(now);
  const content = await vault.read(path);
  const sep = content.endsWith("\n\n") ? "" : content.endsWith("\n") ? "\n" : "\n\n";
  await vault.save(path, `${content}${sep}## ${clockTime(now)}\n${text}\n`);
  return path;
}

/** The "## 21:40" entries of a diary note, newest last. */
export function diaryEntries(content: string): { time: string; text: string }[] {
  return content
    .split(/^## /m)
    .slice(1)
    .map((chunk) => {
      const [time, ...rest] = chunk.split("\n");
      return { time: time.trim(), text: rest.join("\n").trim() };
    });
}
