import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { lights } from "./preview";

const SIZE = 160;

/**
 * Draws small pictures of options (a hairstyle, a pet breed...) for the
 * creator's tiles, with one small off-screen renderer. Jobs run one per frame
 * so the creator stays smooth while the pictures fill in.
 */
export class Thumbnails {
  private renderer: WebGLRenderer | null = null;
  private scene = new Scene();
  private camera = new PerspectiveCamera(28, 1, 0.02, 30);
  private cache = new Map<string, string>();
  private queue: { key: string; make: () => Shot | Promise<Shot>; done: (url: string) => void }[] =
    [];
  private running = false;

  constructor() {
    this.scene.add(...lights(false));
  }

  /** Calls `done` with a picture for `key`, making it with `make` if it is not cached. */
  request(key: string, make: () => Shot | Promise<Shot>, done: (url: string) => void) {
    const hit = this.cache.get(key);
    if (hit) return done(hit);
    this.queue = this.queue.filter((j) => j.key !== key);
    this.queue.push({ key, make, done });
    if (!this.running) this.run();
  }

  /** Forgets queued jobs, e.g. when you switch pages. */
  clearQueue() {
    this.queue = [];
  }

  private run = async () => {
    const job = this.queue.shift();
    if (!job) return void (this.running = false);
    this.running = true;
    try {
      const url = this.draw(await job.make());
      this.cache.set(job.key, url);
      job.done(url);
    } catch {
      // No WebGL (or a broken option): the tile keeps its text label.
    }
    requestAnimationFrame(this.run);
  };

  private draw(shot: Shot): string {
    const renderer = this.getRenderer();
    this.scene.add(shot.object);
    const dir = new Vector3(
      Math.sin(shot.angle ?? 0.35),
      shot.lift ?? 0.12,
      Math.cos(shot.angle ?? 0.35),
    ).normalize();
    this.camera.position.copy(shot.target).addScaledVector(dir, shot.distance);
    this.camera.lookAt(shot.target);
    renderer.render(this.scene, this.camera);
    this.scene.remove(shot.object);
    shot.dispose?.();
    return renderer.domElement.toDataURL("image/png");
  }

  private getRenderer() {
    if (this.renderer) return this.renderer;
    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(SIZE, SIZE, false);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    return this.renderer;
  }

  dispose() {
    this.queue = [];
    this.renderer?.dispose();
    this.renderer = null;
  }
}

export interface Shot {
  object: Object3D;
  target: Vector3;
  distance: number;
  /** Camera angle around the subject, radians from the front. */
  angle?: number;
  lift?: number;
  dispose?: () => void;
}
