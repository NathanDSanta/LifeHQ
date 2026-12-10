import { CanvasTexture, CircleGeometry, Mesh, MeshBasicMaterial } from "three";

let texture: CanvasTexture | null = null;

/** A soft round darkening, drawn once and shared by every blob. */
function blobTexture(): CanvasTexture {
  if (texture) return texture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  texture = new CanvasTexture(canvas);
  return texture;
}

/**
 * A blob shadow: a soft dark disc on the floor. The Light preset uses these
 * instead of sun shadows, which cost a shadow map pass every frame.
 */
export function makeBlob(radius: number): Mesh {
  const material = new MeshBasicMaterial({
    map: blobTexture(),
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const blob = new Mesh(new CircleGeometry(radius, 24), material);
  blob.rotation.x = -Math.PI / 2;
  blob.renderOrder = 1;
  return blob;
}
