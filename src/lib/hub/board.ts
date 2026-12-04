import {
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

/** The area of a board where pictures go, in the board's own space (it faces +z). */
interface BoardArea {
  w: number;
  h: number;
}

/**
 * Pins pictures to every picture board in the room, like photos on cork: up to
 * three per row, each in a white frame, slightly tilted.
 */
export function pinPictures(room: Room, urls: string[]) {
  for (const board of room.interactables.filter((i) => i.action === "board")) {
    const old = board.object.getObjectByName(NAME);
    if (old) {
      old.removeFromParent();
      release(old);
    }
    const area = board.object.userData.board as BoardArea | undefined;
    if (!urls.length || !area) continue;
    const pinned = layout(area, urls);
    pinned.name = NAME;
    board.object.add(pinned);
  }
}

function layout(area: BoardArea, urls: string[]): Group {
  const group = new Group();
  const cols = Math.min(3, urls.length);
  const rows = Math.ceil(urls.length / cols);
  const cell = Math.min(area.w / cols, area.h / rows);
  urls.forEach((url, i) => {
    const photo = framed(url, cell * 0.82);
    const col = i % cols;
    const row = Math.floor(i / cols);
    photo.position.set((col - (cols - 1) / 2) * cell, ((rows - 1) / 2 - row) * cell, 0);
    photo.rotation.z = (((i * 37) % 7) - 3) * 0.02;
    group.add(photo);
  });
  group.position.z = 0.07;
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
