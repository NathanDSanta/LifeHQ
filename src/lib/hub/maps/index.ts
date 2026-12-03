import { buildBedroom } from "./bedroom";
import { buildShelter } from "./shelter";
import { buildSimpleRoom } from "./simpleRoom";
import { buildSpaceship } from "./spaceship";
import type { MapDef } from "./types";

/** Rooms that ship with LifeHQ. Your own Blender rooms are added from .lifehq/maps. */
export const BUILTIN_MAPS: MapDef[] = [
  {
    id: "simple",
    name: "Starter room",
    description: "A plain square room.",
    build: buildSimpleRoom,
  },
  {
    id: "spaceship",
    name: "Spaceship bridge",
    description: "Captain's log among the stars.",
    build: buildSpaceship,
  },
  {
    id: "shelter",
    name: "Mountain shelter",
    description: "Log cabin with a campfire.",
    build: buildShelter,
  },
  {
    id: "bedroom",
    name: "Gamer bedroom",
    description: "RGB, monitors and a comfy bed.",
    build: buildBedroom,
  },
];

export type { MapDef, BuiltRoom } from "./types";
