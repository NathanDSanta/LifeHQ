import type { Group } from "three";
import type { SkyView } from "../sky/skyView";

export interface BuiltRoom {
  root: Group;
  /** Called every frame, for things like a flickering fire. */
  update?: (time: number) => void;
  /** Windows that show the sky outside, following the time of day and the weather. */
  skies?: SkyView[];
}

export interface MapDef {
  id: string;
  name: string;
  description: string;
  build: () => BuiltRoom | Promise<BuiltRoom>;
}
