import {
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  type Object3D,
  type Texture,
} from "three";
import type { Room } from "./room";

const NAME = "lifehq-pinned-pictures";
const loader = new TextureLoader();
const textures = new Map<string, Texture>();

/**
 * Pins pictures to every picture board in the room, like photos on cork: up to
 * three per row, each in a white frame, slightly tilted.
 */
export function pinPictures(room: Room, urls: string[]) {
  for (const board of room.interactables.filter((i) => i.action === "board")) {
    const old = board.object.parent?.getObjectByName(`${NAME}-${board.object.uuid}`);
    if (old) {
      old.removeFromParent();
      release(old);
    }
    if (!urls.length) continue;
    const pinned = layout(new Box3().setFromObject(board.object), urls);
    pinned.name = `${NAME}-${board.object.uuid}`;
    board.object.parent?.add(pinned);
  }
}

function layout(box: Box3, urls: string[]): Group {
  const group = new Group();
  const facesX = box.max.x - box.min.x < box.max.z - box.min.z; // hangs on the left wall
  const width = (facesX ? box.max.z - box.min.z : box.max.x - box.min.x) * 0.9;
  const height = (box.max.y - box.min.y) * 0.9;
  const cols = Math.min(3, urls.length);
  const rows = Math.ceil(urls.length / cols);
  const cell = Math.min(width / cols, height / rows);
  urls.forEach((url, i) => {
    const photo = framed(url, cell * 0.82);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const u = (col - (cols - 1) / 2) * cell;
    const v = ((rows - 1) / 2 - row) * cell;
    photo.rotation.z = (((i * 37) % 7) - 3) * 0.02;
    group.add(photo);
    photo.position.set(u, v, 0);
  });
  const cy = (box.min.y + box.max.y) / 2;
  if (facesX) {
    group.rotation.y = Math.PI / 2;
    group.position.set(box.max.x + 0.012, cy, (box.min.z + box.max.z) / 2);
  } else {
    group.position.set((box.min.x + box.max.x) / 2, cy, box.max.z + 0.012);
  }
  return group;
}

/** A photo with a white border; it keeps the picture's shape once the image loads. */
function framed(url: string, size: number): Group {
  const photo = new Group();
  const frame = new Mesh(
    new PlaneGeometry(size, size),
    new MeshStandardMaterial({ color: "#fbfaf4", roughness: 0.8 }),
  );
  const image = new Mesh(
    new PlaneGeometry(size * 0.86, size * 0.86),
    new MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }),
  );
  image.position.z = 0.002;
  photo.add(frame, image);
  textureFor(url, (texture) => {
    const img = texture.image as { width: number; height: number };
    const aspect = img.width / img.height || 1;
    const [w, h] = aspect >= 1 ? [1, 1 / aspect] : [aspect, 1];
    image.scale.set(w, h, 1);
    frame.scale.set(w * 0.86 + 0.14, h * 0.86 + 0.14, 1);
    const m = image.material as MeshStandardMaterial;
    m.map = texture;
    m.needsUpdate = true;
  });
  return photo;
}

function textureFor(url: string, done: (t: Texture) => void) {
  const hit = textures.get(url);
  if (hit) return done(hit);
  loader.load(url, (texture) => {
    texture.colorSpace = SRGBColorSpace;
    textures.set(url, texture);
    done(texture);
  });
}

/** Frees the frames' GPU memory; the pictures stay cached for the next time. */
function release(group: Object3D) {
  group.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    (mesh.material as MeshStandardMaterial).dispose();
  });
}
