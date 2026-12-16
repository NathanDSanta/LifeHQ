import { Group, PointLight } from "three";
import { slotDef, variantFor } from "./catalog";
import { loadParts } from "./models";
import { themeById } from "./themes";
import {
  SLOTS,
  type BuiltRoom,
  type Glow,
  type Made,
  type RoomChoice,
  type SlotId,
  type Theme,
} from "./types";

/** Builds the chosen room: the theme's walls and scenery, with a piece in every slot. */
export async function buildRoom(choice: RoomChoice): Promise<BuiltRoom> {
  const theme = themeById(choice.theme);
  const [scenery, pieces] = await Promise.all([
    theme.build(),
    Promise.all(SLOTS.map((slot) => buildPiece(theme, slot, choice.picks[slot]))),
  ]);
  const root = new Group();
  root.add(scenery.shell, scenery.exterior, ...pieces.map((p) => p.object));
  const updates = [scenery.update, ...pieces.map((p) => p.update)].filter((u) => !!u);
  return {
    root,
    exterior: scenery.exterior,
    skies: pieces.flatMap((p) => (p.sky ? [p.sky] : [])),
    update: (time) => updates.forEach((u) => u(time)),
  };
}

/** One slot's piece, standing at the theme's place for that slot. */
async function buildPiece(theme: Theme, slot: SlotId, pick: string | undefined): Promise<Made> {
  const def = slotDef(slot);
  const variant = variantFor(slot, pick, theme.defaults[slot]);
  const anchor = theme.anchors[slot];
  const group = new Group();
  const made = variant.make?.(theme);
  if (made) group.add(made.object);
  for (const part of await loadParts(variant.parts ?? [])) group.add(part);
  if (variant.glow) group.add(lampLight(variant.glow));
  group.position.set(anchor.x, anchor.y ?? 0, anchor.z);
  group.rotation.y = anchor.turn;
  group.userData = {
    ...made?.object.userData,
    ...(def.action
      ? { lifehq: def.action, lifehq_label: def.label }
      : def.flat
        ? {}
        : { lifehq: "solid" }),
    ...(variant.seat ? { seat: variant.seat } : {}),
  };
  return { object: group, sky: made?.sky, update: made?.update };
}

function lampLight(glow: Glow) {
  const light = new PointLight(glow.color, (glow.power ?? 1) * 2.2, 5, 1.6);
  light.position.set(0, glow.y, 0.15);
  return light;
}
