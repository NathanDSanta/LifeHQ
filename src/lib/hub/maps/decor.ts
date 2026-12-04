import { Group, type ColorRepresentation } from "three";
import { box, canvasMaterial, cylinder, mat, paint, sphere } from "./kit";

/** Small decorations that make a room feel lived in. Positions are on the floor, in metres. */

/** A pot with a bushy plant of overlapping leaves. */
export function pottedPlant(
  x: number,
  z: number,
  scale = 1,
  leaf: ColorRepresentation = "#4caf50",
) {
  const g = new Group();
  g.add(
    cylinder(0.2, 0.35, mat("#c9764a"), 0, 0, 0),
    cylinder(0.22, 0.05, mat("#a85d38"), 0, 0.33, 0),
  );
  const leaves = [mat(leaf), mat("#3d8b40"), mat("#66bb6a")];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.3;
    const r = i === 0 ? 0 : 0.14 + (i % 3) * 0.04;
    g.add(
      sphere(
        0.16 - (i % 3) * 0.02,
        leaves[i % 3],
        Math.cos(a) * r,
        0.55 + (i % 4) * 0.1,
        Math.sin(a) * r,
      ),
    );
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  g.userData.lifehq = "solid";
  return g;
}

/** A few books lying on top of each other. */
export function bookStack(
  x: number,
  y: number,
  z: number,
  colors = ["#e76f51", "#2a9d8f", "#e9c46a"],
) {
  const g = new Group();
  colors.forEach((c, i) => {
    const b = box(0.28 - i * 0.02, 0.05, 0.2, mat(c), 0, i * 0.05, 0);
    b.rotation.y = (i - 1) * 0.25;
    g.add(b);
  });
  g.position.set(x, y, z);
  return g;
}

/** A mug, maybe of tea. */
export function mug(x: number, y: number, z: number, color: ColorRepresentation = "#f4f1ea") {
  const g = new Group();
  g.add(
    cylinder(0.05, 0.1, mat(color), 0, 0, 0),
    cylinder(0.042, 0.01, mat("#6b3e26"), 0, 0.092, 0),
  );
  g.position.set(x, y, z);
  return g;
}

/** A framed picture on the back wall (z = -4), painted with a little landscape. */
export function frameOnBackWall(x: number, y: number, w: number, h: number, hue: string) {
  const art = paint(96, 64, (ctx) => {
    ctx.fillStyle = hue;
    ctx.fillRect(0, 0, 96, 64);
    ctx.fillStyle = "#ffffff55";
    ctx.beginPath();
    ctx.arc(70, 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#00000044";
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(30, 30);
    ctx.lineTo(55, 50);
    ctx.lineTo(75, 35);
    ctx.lineTo(96, 64);
    ctx.fill();
  });
  const picture = canvasMaterial(art);
  picture.emissiveIntensity = 0.25;
  const g = new Group();
  g.add(
    box(w + 0.08, h + 0.08, 0.04, mat("#3b2a20"), 0, -0.04, 0),
    box(w, h, 0.02, picture, 0, 0, 0.025),
  );
  g.position.set(x, y, -3.96);
  return g;
}

/** A round wall clock on the left wall (x = -4). */
export function clockOnLeftWall(z: number, y: number) {
  const face = paint(64, 64, (ctx) => {
    ctx.fillStyle = "#fdfdfd";
    ctx.beginPath();
    ctx.arc(32, 32, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b2d42";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.lineTo(32, 12);
    ctx.moveTo(32, 32);
    ctx.lineTo(46, 38);
    ctx.stroke();
  });
  const disc = cylinder(0.25, 0.04, canvasMaterial(face), 0, 0, 0, 32);
  disc.rotation.z = Math.PI / 2;
  disc.material.emissiveIntensity = 0.2;
  const g = new Group();
  g.add(disc);
  g.position.set(-3.96, y, z);
  return g;
}

/** A round cushion, for sofas and beds. */
export function cushion(x: number, y: number, z: number, color: ColorRepresentation) {
  const c = sphere(0.18, mat(color), x, y, z);
  c.scale.set(1, 0.6, 0.4);
  return c;
}

/** A soft round bed for pets. */
export function petBed(x: number, z: number, color: ColorRepresentation = "#ff9fb2") {
  const g = new Group();
  const rim = cylinder(0.35, 0.14, mat(color), 0, 0, 0, 24);
  const pad = cylinder(0.28, 0.06, mat("#fff3e6"), 0, 0.1, 0, 24);
  g.add(rim, pad);
  g.position.set(x, 0, z);
  return g;
}
