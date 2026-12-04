import { Group } from "three";
import { scatter } from "../models";
import { mat } from "../shapes";
import type { Theme } from "../types";
import { ceilingLight, ground, squareAnchors, squareShell } from "./shell";

const SIZE = 5.2;

/** A bright bedroom in a little garden. */
export const bedroom: Theme = {
  id: "bedroom",
  name: "Bedroom",
  description: "A bright bedroom with a garden outside.",
  accent: "#f08fa9",
  light: "#fff3e2",
  backdrop: "linear-gradient(180deg, #9fd3f2, #d9f0d2)",
  anchors: squareAnchors(SIZE),
  defaults: {
    bed: "blue",
    sofa: "yellow",
    desk: "office",
    window: "square",
    board: "cork",
    shelf: "bookcase",
    music: "radio",
    lamp: "standing",
    side: "nightstand",
    plant: "potted",
    rug: "oval-yellow",
  },
  async build() {
    const shell = squareShell({
      size: SIZE,
      height: 2.5,
      floor: mat("#e2bd8e"),
      wall: mat("#f6e7d6"),
    });
    shell.add(ceilingLight("#fff1dc", 3, 2.4));
    const exterior = new Group();
    exterior.add(ground(6.6, "#9ed682"), await garden());
    return { shell, exterior };
  },
};

function garden() {
  return scatter(
    [
      ["kn-tree_oak", -4.3, -1.2, 0, 2.1],
      ["kn-tree_default", -1.3, -4.4, 1, 2],
      ["kn-tree_fat", 2.4, -4.2, 2, 2.1],
      ["kn-tree_detailed", -4.4, 2.6, 0.5, 1.8],
      ["kn-plant_bushLarge", 3.4, -2.2, 0, 1.6],
      ["kn-plant_bush", 3.5, 2.4, 1, 1.4],
      ["kn-plant_bushLarge", -2.3, 3.6, 2, 1.5],
      ["kn-flower_redA", 3.3, 0.4, 0, 1.3],
      ["kn-flower_yellowA", 3.6, 0.9, 1, 1.3],
      ["kn-flower_purpleA", 3.2, 1.4, 2, 1.3],
      ["kn-flower_yellowA", 0.6, 3.4, 0, 1.3],
      ["kn-flower_redA", 1.3, 3.7, 2, 1.3],
      ["kn-flower_purpleA", -0.4, 3.5, 1, 1.3],
      ["kn-grass_large", 2.4, 3.3, 0, 1.2],
      ["kn-grass", 3.9, -0.8, 1, 1.2],
      ["kn-grass_large", -3.6, 3.9, 0, 1.2],
      ["kn-rock_smallA", 4.3, 1.9, 0.4, 1.2],
      ["kn-mushroom_redGroup", -3.4, 1.2, 0, 1.2],
      ["kn-path_stone", 3.6, 3.6, 0.8, 1],
      ["kn-path_stone", 4.6, 4.6, 0.8, 1],
      ["kn-fence_simple", 4.9, -2.6, Math.PI / 2, 1],
      ["kn-fence_simple", 4.9, -4.2, Math.PI / 2, 1],
    ],
    -0.14,
  );
}
