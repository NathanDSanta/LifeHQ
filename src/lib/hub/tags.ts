import type { Object3D } from "three";

/**
 * How a room tells LifeHQ what its furniture does.
 *
 * In Blender, select an object (or an Empty that groups several objects) and add
 * a Custom Property named `lifehq` whose value is one of these actions. Export
 * as glTF with "Custom Properties" ticked; Three.js puts them in `userData`.
 * Naming an object `LHQ_music` (etc.) works too.
 */
export const ACTIONS = [
  "diary",
  "notes",
  "tasks",
  "music",
  "dashboard",
  "calendar",
  "settings",
  "board",
  "seat",
] as const;

export type HubAction = (typeof ACTIONS)[number];

export interface Interactable {
  object: Object3D;
  action: HubAction;
  label: string;
}

const LABELS: Record<HubAction, string> = {
  diary: "Diary",
  notes: "Notes",
  tasks: "Tasks",
  music: "Music",
  dashboard: "Dashboard",
  calendar: "Calendar",
  settings: "Settings",
  board: "Picture board",
  seat: "Sit down",
};

/** The `lifehq` tag of one object, from its custom property or its name. */
export function tagOf(object: Object3D): string | null {
  const prop = object.userData?.lifehq;
  if (typeof prop === "string") return prop.toLowerCase();
  const match = /^LHQ_([a-z]+)/i.exec(object.name);
  return match ? match[1].toLowerCase() : null;
}

function isAction(tag: string | null): tag is HubAction {
  return ACTIONS.includes(tag as HubAction);
}

/** Every tagged object in a room. Children of a tagged group are not listed again. */
export function findInteractables(root: Object3D): Interactable[] {
  const found: Interactable[] = [];
  const visit = (object: Object3D) => {
    const tag = tagOf(object);
    if (isAction(tag)) {
      const label = String(object.userData?.lifehq_label ?? LABELS[tag]);
      found.push({ object, action: tag, label });
      return;
    }
    object.children.forEach(visit);
  };
  visit(root);
  return found;
}

/** The interactable an object belongs to: itself or its nearest tagged ancestor. */
export function interactableFor(object: Object3D | null, all: Interactable[]): Interactable | null {
  for (let o = object; o; o = o.parent) {
    const hit = all.find((i) => i.object === o);
    if (hit) return hit;
  }
  return null;
}

/** The walkable floor: the object tagged `floor`, if the room has one. */
export function findFloor(root: Object3D): Object3D | null {
  let floor: Object3D | null = null;
  root.traverse((o) => {
    if (!floor && tagOf(o) === "floor") floor = o;
  });
  return floor;
}

/** Objects the character walks around: interactables, plus anything tagged `solid`. */
export function findSolids(root: Object3D): Object3D[] {
  const solids: Object3D[] = [];
  const visit = (o: Object3D) => {
    const tag = tagOf(o);
    if (tag === "solid" || isAction(tag)) return void solids.push(o);
    o.children.forEach(visit);
  };
  visit(root);
  return solids;
}
