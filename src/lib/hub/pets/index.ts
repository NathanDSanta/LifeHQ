import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry } from "three";
import { buildBird } from "./bird";
import { styleOf, type PetLook, type Species } from "./look";
import { buildQuadruped, type QuadSpec } from "./quadruped";
import { buildSnake } from "./snake";
import type { PetBody } from "./types";
import type { PetStyle } from "./look";

const LEGS = { short: 0.07, normal: 0.13, long: 0.18 };

function catSpec(): QuadSpec {
  return {
    length: 0.42,
    bodyR: 0.11,
    legLen: 0.13,
    legR: 0.03,
    headR: 0.1,
    snout: 0.35,
    ears: "pointy",
    earSize: 1,
    tail: "straight",
    tailLen: 0.34,
    gait: "walk",
    speed: 2.4,
  };
}

function dogSpec(style: PetStyle): QuadSpec {
  const legLen = LEGS[style.legs ?? "normal"];
  return {
    length: style.legs === "short" ? 0.48 : 0.52,
    bodyR: 0.13,
    legLen,
    legR: 0.037,
    headR: 0.115,
    snout: style.snout ?? 1,
    ears: style.ears ?? "pointy",
    earSize: style.ears === "floppy" ? 1 : 0.85,
    tail: style.tail ?? "straight",
    tailLen: style.tail === "fluffy" ? 0.3 : 0.24,
    gait: "walk",
    speed: 2.6,
  };
}

const SPECS: Record<Exclude<Species, "dog" | "snake" | "bird">, () => QuadSpec> = {
  cat: catSpec,
  hamster: () => ({
    length: 0.24,
    bodyR: 0.1,
    legLen: 0.025,
    legR: 0.02,
    headR: 0.085,
    snout: 0.25,
    ears: "round",
    earSize: 1,
    tail: "none",
    tailLen: 0,
    gait: "scurry",
    speed: 1.9,
    sitsUp: true,
  }),
  bunny: () => ({
    length: 0.3,
    bodyR: 0.11,
    legLen: 0.05,
    legR: 0.028,
    headR: 0.09,
    snout: 0.3,
    ears: "long",
    earSize: 1,
    tail: "puff",
    tailLen: 0,
    gait: "hop",
    speed: 2.3,
    sitsUp: true,
  }),
  turtle: () => ({
    length: 0.32,
    bodyR: 0.11,
    legLen: 0.04,
    legR: 0.03,
    headR: 0.06,
    snout: 0,
    ears: "none",
    earSize: 0,
    tail: "stub",
    tailLen: 0,
    gait: "crawl",
    speed: 1.1,
    shell: true,
  }),
};

/** Pets are drawn a bit bigger than life so they read well from the isometric camera. */
const SCALE = 1.25;

/** Builds the 3D body for a pet look. */
export function buildPet(look: PetLook): PetBody {
  const body = buildBody(look);
  body.root.scale.multiplyScalar(SCALE * (0.75 + (look.size ?? 0.5) * 0.5));
  if (body.neck && look.collar && look.collar !== "none") body.neck.add(collar(look.collar));
  return body;
}

/** A leather-look band with a little gold tag. */
function collar(color: string): Group {
  const group = new Group();
  const band = new Mesh(
    new TorusGeometry(0.062, 0.012, 8, 28),
    new MeshStandardMaterial({ color, roughness: 0.55 }),
  );
  band.scale.set(1, 0.9, 1);
  const tag = new Mesh(
    new CylinderGeometry(0.014, 0.014, 0.004, 16),
    new MeshStandardMaterial({ color: "#f2c230", metalness: 0.8, roughness: 0.3 }),
  );
  tag.rotation.x = Math.PI / 2;
  tag.position.set(0, -0.07, 0.012);
  group.add(band, tag);
  group.rotation.x = -0.35;
  return group;
}

function buildBody(look: PetLook): PetBody {
  const style = styleOf(look);
  switch (look.species) {
    case "snake":
      return buildSnake(style);
    case "bird":
      return buildBird(style);
    case "dog":
      return buildQuadruped(dogSpec(style), style);
    case "bunny":
      return buildQuadruped(
        { ...SPECS.bunny(), ears: style.ears === "floppy" ? "floppy" : "long" },
        style,
      );
    default:
      return buildQuadruped(SPECS[look.species](), style);
  }
}

export type { PetBody, PetFrame, PetMood } from "./types";
