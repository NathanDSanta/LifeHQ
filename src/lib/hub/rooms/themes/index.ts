import type { Theme } from "../types";
import { bedroom } from "./bedroom";
import { cabin } from "./cabin";
import { pod } from "./pod";
import { tower } from "./tower";

export const THEMES: Theme[] = [bedroom, cabin, tower, pod];

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
