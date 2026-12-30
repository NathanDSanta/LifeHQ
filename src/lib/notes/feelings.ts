import { diaryDay } from "../vault/tasks";
import { listField } from "./fields";

/** How a day felt: a list of words in its `feeling` property (`feelings` works too). */
export function feelings(content: string): { key: string; words: string[] } {
  const words = listField(content, "feelings");
  return words.length
    ? { key: "feelings", words }
    : { key: "feeling", words: listField(content, "feeling") };
}

/** Every word used for a day so far, the most used first. */
export function feelingsUsed(notes: { path: string; content: string }[]): string[] {
  const count = new Map<string, number>();
  for (const note of notes) {
    if (!/^feelings?:/m.test(note.content) || !diaryDay(note.path)) continue;
    for (const word of feelings(note.content).words) count.set(word, (count.get(word) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([word]) => word);
}
