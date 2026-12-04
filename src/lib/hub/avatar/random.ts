import type { Catalog } from "./kit";
import {
  BODIES,
  EYE_COLORS,
  FACE_PARTS,
  HAIR_COLORS,
  LIP_COLORS,
  OPTIONAL,
  SKIN_TONES,
  SLIDERS,
  SLOTS,
  pick,
  type AvatarLook,
  type Slider,
} from "./look";

/** How often an optional slot is filled in a random look. */
const CHANCE: Partial<Record<string, number>> = {
  hair: 0.92,
  beard: 0.3,
  glasses: 0.25,
  hat: 0.1,
  earrings: 0.3,
};

const around = () => 0.5 + (Math.random() - 0.5) * 0.6;

/** A random but sensible look from the kit, for the dice button. */
export function randomLook(kit: Catalog): AvatarLook {
  const body = pick(BODIES);
  const outfit: AvatarLook["outfit"] = {};
  for (const slot of SLOTS) {
    const styles = kit.slots[slot];
    if (!styles?.length) continue;
    if (OPTIONAL.includes(slot) && Math.random() > (CHANCE[slot] ?? 0.5)) continue;
    if (slot === "beard" && body === "female") continue;
    outfit[slot] = pick(pick(styles).variants).id;
  }
  const face = Object.fromEntries(
    FACE_PARTS.map((part) => [part, pick(kit.face[part]).id]),
  ) as AvatarLook["face"];
  return {
    body,
    ...(Object.fromEntries(SLIDERS.map((s) => [s, around()])) as Record<Slider, number>),
    skin: pick(SKIN_TONES),
    hairColor: pick(HAIR_COLORS),
    eyeColor: pick(EYE_COLORS),
    lipColor: pick(LIP_COLORS),
    outfit,
    face,
  };
}
