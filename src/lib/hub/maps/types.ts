import type { Group } from "three";

export interface BuiltRoom {
  root: Group;
  /** Called every frame, for things like a flickering fire. */
  update?: (time: number) => void;
}

export interface MapDef {
  id: string;
  name: string;
  description: string;
  build: () => BuiltRoom | Promise<BuiltRoom>;
}
