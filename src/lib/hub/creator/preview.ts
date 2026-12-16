import {
  ACESFilmicToneMapping,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

/**
 * The creator's big preview: your character on a lit podium. Drag to turn
 * around it, scroll to zoom; the camera glides to the part you are editing.
 */
export class CreatorPreview {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.05, 50);
  private renderer: WebGLRenderer;
  private controls: OrbitControls;
  private subject = new Group();
  private goal: { target: Vector3; distance: number } | null = null;
  private frame = 0;
  private last = performance.now();
  private observer: ResizeObserver;

  constructor(
    private container: HTMLElement,
    private onFrame: (dt: number, t: number) => void,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.camera.position.set(0.9, 1.3, 3.2);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.45;
    this.controls.maxDistance = 5;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.target.set(0, 0.9, 0);
    this.controls.addEventListener("start", () => (this.goal = null));
    this.scene.add(this.subject, podium(), ...lights());
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.loop);
  }

  /** Puts something new on the podium (the old one is removed, not disposed). */
  show(object: Object3D) {
    this.subject.clear();
    this.subject.add(object);
  }

  /** Glides the camera to look at `target` from `distance` metres away. */
  focus(target: Vector3, distance: number) {
    this.goal = { target, distance };
  }

  /** Jumps the camera to look at `target` from `distance` away, from the front and a bit above. */
  place(target: Vector3, distance: number, lift = 0.35) {
    this.goal = null;
    this.controls.target.copy(target);
    const dir = new Vector3(0.45, lift, 1).normalize();
    this.camera.position.copy(target).addScaledVector(dir, distance);
  }

  /** Turns the view around the subject, e.g. from the arrow buttons. */
  spin(angle: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new Vector3(0, 1, 0), angle);
    this.camera.position.copy(this.controls.target).add(offset);
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.onFrame(dt, now);
    this.glide(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private glide(dt: number) {
    if (!this.goal) return;
    const { target, distance } = this.goal;
    const k = 1 - Math.exp(-dt * 7);
    this.controls.target.lerp(target, k);
    const offset = this.camera.position.clone().sub(this.controls.target);
    const length = offset.length() + (distance - offset.length()) * k;
    this.camera.position.copy(this.controls.target).add(offset.setLength(length));
    if (this.controls.target.distanceTo(target) < 0.002 && Math.abs(length - distance) < 0.002)
      this.goal = null;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Soft studio light: a warm key, a cool fill from the sky and a coloured rim from behind. */
export function lights(shadows = true): Object3D[] {
  const key = new DirectionalLight("#fff1e0", 2.4);
  key.position.set(2, 3.5, 3);
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -1.5;
  key.shadow.camera.right = key.shadow.camera.top = 1.5;
  key.shadow.bias = -0.0005;
  const rim = new DirectionalLight("#9d8cff", 2.2);
  rim.position.set(-2.5, 2.5, -3);
  const fill = new DirectionalLight("#bfe6ff", 0.7);
  fill.position.set(-3, 1, 2);
  const front = new DirectionalLight("#fff6ee", 0.9);
  front.position.set(0, 1.6, 4);
  return [new HemisphereLight("#ffffff", "#5a5270", 1.1), key, rim, fill, front];
}

function podium() {
  const group = new Group();
  const base = new Mesh(
    new CylinderGeometry(0.62, 0.68, 0.08, 64),
    new MeshStandardMaterial({ color: "#232742", roughness: 0.4, metalness: 0.3 }),
  );
  base.position.y = -0.04;
  base.receiveShadow = true;
  const glow = new Mesh(
    new TorusGeometry(0.66, 0.008, 8, 96),
    new MeshStandardMaterial({ color: "#8b7bff", emissive: "#8b7bff", emissiveIntensity: 2 }),
  );
  glow.rotation.x = Math.PI / 2;
  group.add(base, glow);
  return group;
}
