/** A skin changes the look of the hub: console colours, character colour and light tint. */
export interface Skin {
  id: string;
  name: string;
  consoleBg: string;
  consoleText: string;
  consoleAccent: string;
  character: string;
  light: string;
}

export const SKINS: Skin[] = [
  {
    id: "neon",
    name: "Neon",
    consoleBg: "rgba(10, 12, 32, 0.92)",
    consoleText: "#9ff7e0",
    consoleAccent: "#8b7bff",
    character: "#ffb347",
    light: "#d9d4ff",
  },
  {
    id: "cozy",
    name: "Cozy",
    consoleBg: "rgba(38, 24, 16, 0.94)",
    consoleText: "#ffe2b8",
    consoleAccent: "#ff9f43",
    character: "#7fc8a9",
    light: "#ffd9b0",
  },
  {
    id: "terminal",
    name: "Retro terminal",
    consoleBg: "rgba(0, 0, 0, 0.94)",
    consoleText: "#39ff6a",
    consoleAccent: "#39ff6a",
    character: "#39ff6a",
    light: "#e6ffe9",
  },
  {
    id: "sakura",
    name: "Sakura",
    consoleBg: "rgba(48, 20, 36, 0.92)",
    consoleText: "#ffd6e8",
    consoleAccent: "#ff7eb6",
    character: "#ff9ec7",
    light: "#ffe4f1",
  },
];

export function skinById(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}
