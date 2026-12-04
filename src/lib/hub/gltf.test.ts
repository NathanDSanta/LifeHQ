// Integration test: a room exported to .glb and loaded back keeps its LifeHQ tags,
// exactly like a room exported from Blender with "Custom Properties" ticked.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { MemoryStore } from "../fs/memoryStore";
import { loadModel } from "./assets";
import { findFloor, findInteractables } from "./tags";

function tinyRoom() {
  const room = new Group();
  const floor = new Mesh(new BoxGeometry(8, 0.2, 8), new MeshStandardMaterial());
  floor.userData = { lifehq: "floor" };
  const sofa = new Group();
  sofa.userData = { lifehq: "seat", lifehq_label: "Comfy sofa" };
  sofa.add(new Mesh(new BoxGeometry(2, 0.5, 1), new MeshStandardMaterial()));
  room.add(floor, sofa);
  return room;
}

it("keeps furniture tags through a .glb round trip", async () => {
  const glb = (await new GLTFExporter().parseAsync(tinyRoom(), { binary: true })) as ArrayBuffer;
  const store = new MemoryStore();
  await store.writeBytes(".lifehq/maps/test.glb", new Uint8Array(glb));

  const { scene } = await loadModel(store, "maps", "test");

  expect(findFloor(scene)).not.toBeNull();
  expect(findInteractables(scene).map((i) => [i.action, i.label])).toEqual([
    ["seat", "Comfy sofa"],
  ]);
});
