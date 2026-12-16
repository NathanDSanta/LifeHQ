import { Group, Mesh } from "three";
import { nextMode } from "./controlMode";
import { Pet } from "./pet";
import { approachPoint, freeSpotNear, resolveMove, screenToFloor, stepTowards } from "./movement";
import { findFloor, findInteractables, findSolids, interactableFor } from "./tags";

describe("control mode", () => {
  it("switches to roaming when the window loses focus", () => {
    expect(nextMode("player", "blur")).toBe("roaming");
  });
  it("stays seated when the window loses focus", () => {
    expect(nextMode("seated", "blur")).toBe("seated");
  });
  it("takes control back on any input", () => {
    expect(nextMode("roaming", "input")).toBe("player");
    expect(nextMode("seated", "input")).toBe("seated");
  });
});

describe("movement", () => {
  const floor = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 };
  const sofa = { minX: 1, maxX: 2, minZ: -1, maxZ: 1 };

  it("steps towards a target without overshooting", () => {
    expect(stepTowards({ x: 0, z: 0 }, { x: 3, z: 4 }, 1)).toEqual({ x: 0.6, z: 0.8 });
    expect(stepTowards({ x: 0, z: 0 }, { x: 0.5, z: 0 }, 1)).toEqual({ x: 0.5, z: 0 });
  });

  it("stays inside the floor", () => {
    expect(resolveMove({ x: 3.9, z: 0 }, { x: 5, z: 0 }, floor, [])).toEqual({ x: 4, z: 0 });
  });

  it("slides along furniture instead of entering it", () => {
    expect(resolveMove({ x: 0.9, z: 0 }, { x: 1.1, z: 0.2 }, floor, [sofa])).toEqual({
      x: 0.9,
      z: 0.2,
    });
  });

  it("walks up to the nearest side of furniture", () => {
    expect(approachPoint({ x: -3, z: 0 }, sofa, 0.5)).toEqual({ x: 0.5, z: 0 });
  });

  it("puts the pet beside its owner, never inside furniture", () => {
    const spot = freeSpotNear({ x: 0.5, z: -0.5 }, floor, [sofa]);
    expect(spot.x).toBeCloseTo(-0.3);
    expect(spot.z).toBeCloseTo(0.1);
  });

  it("maps screen-up to the far corner of the room", () => {
    const f = screenToFloor(0, 1);
    expect(f.x).toBeLessThan(0);
    expect(f.z).toBeLessThan(0);
  });
});

describe("room tags", () => {
  function room() {
    const root = new Group();
    const floor = new Mesh();
    floor.userData.lifehq = "floor";
    const desk = new Group();
    desk.userData = { lifehq: "diary", lifehq_label: "Captain's log" };
    const deskLeg = new Mesh();
    desk.add(deskLeg);
    const speaker = new Mesh();
    speaker.name = "LHQ_music";
    const wall = new Mesh();
    wall.userData.lifehq = "solid";
    root.add(floor, desk, speaker, wall);
    return { root, floor, desk, deskLeg, speaker };
  }

  it("finds tagged groups by custom property or by name", () => {
    const { root } = room();
    const found = findInteractables(root).map((i) => [i.action, i.label]);
    expect(found).toEqual([
      ["diary", "Captain's log"],
      ["music", "Music"],
    ]);
  });

  it("maps a clicked child mesh to its tagged group", () => {
    const { root, desk, deskLeg } = room();
    expect(interactableFor(deskLeg, findInteractables(root))?.object).toBe(desk);
  });

  it("finds the floor and the solid objects", () => {
    const { root, floor } = room();
    expect(findFloor(root)).toBe(floor);
    expect(findSolids(root)).toHaveLength(3);
  });
});

describe("pets", () => {
  it("comes round the sofa to play in front of its owner", () => {
    const pet = new Pet();
    const floor = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 };
    const sofa = { minX: -1, maxX: 1, minZ: -0.5, maxZ: 0.5 };
    pet.pos = { x: 0, z: -1.2 }; // behind the sofa
    const owner = { pos: { x: 0, z: 0 }, activity: "play" as const, facing: 0 };
    for (let i = 0; i < 120; i++) pet.update(1 / 30, i * 33, owner, floor, [sofa]);
    expect(pet.pos.z).toBeGreaterThan(sofa.maxZ);
    expect(pet.mood).toBe("happy");
  });
});
