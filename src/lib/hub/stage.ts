import {
  Box3,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  NeutralToneMapping,
  OrthographicCamera,
  PCFSoftShadowMap,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { mix, type Daylight } from "./sky/daylight";
import { PRESETS, type Preset, type PresetSettings } from "./render/quality";

/** The camera looks at its focus point from this direction (isometric). */
const VIEW_OFFSET = new Vector3(12, 12, 12);
const HOME = new Vector3(0, 0.6, 0);

export interface StageOptions {
  /** Which graphics card to ask for on machines with two (a hint the browser may ignore). */
  powerPreference?: "high-performance" | "low-power";
  /**
   * Anti-alias with post-processing (SMAA or MSAA, per quality preset). The
   * desktop companion keeps the browser's own anti-aliasing and no post-processing.
   */
  post?: boolean;
}

/**
 * The renderer, scene, lights and isometric camera. Rendering runs on the GPU
 * through WebGL; an even sky light and faint, blurred shadows keep the rooms soft.
 */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera();
  readonly renderer: WebGLRenderer;
  readonly sun = new DirectionalLight("#ffffff", 1.1);
  readonly sky = new HemisphereLight("#f3f1ff", "#a79fb8", 1.5);
  /** How many metres of the room fit vertically on screen. */
  viewSize = 9.6;
  private focus = HOME.clone();
  private focusGoal = HOME.clone();
  private zoomGoal: number | null = null;
  private zoomBefore = 1;
  private preset: PresetSettings = PRESETS.balanced;
  private composer: EffectComposer | null = null;
  private post: boolean;

  constructor(
    private container: HTMLElement,
    options: StageOptions = {},
  ) {
    this.post = options.post ?? false;
    this.renderer = new WebGLRenderer({
      antialias: !this.post,
      alpha: true,
      powerPreference: options.powerPreference ?? "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Classic isometric view from the open corner, looking at the two back walls.
    this.placeCamera();
    this.camera.near = 0.1;
    this.camera.far = 100;

    this.sun.position.set(5, 10, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 8;
    this.sun.shadow.bias = -0.0005;
    // Wide, faint shadows: things sit on the floor without hard black edges.
    this.sun.shadow.radius = 7;
    this.sun.shadow.blurSamples = 16;
    this.sun.shadow.intensity = 0.45;
    this.scene.add(this.sun, this.sky);
    this.resize();
  }

  private tint = "#ffffff";
  private light: Daylight | null = null;

  /** The skin's light colour. */
  setTint(color: string) {
    this.tint = color;
    this.applyLight();
  }

  /** Time of day and weather: the sun gets lower, warmer or dimmer; nights are blue. */
  setDaylight(light: Daylight) {
    this.light = light;
    this.applyLight();
  }

  private applyLight() {
    const d = this.light;
    this.sun.color.set(d ? mix(this.tint, d.sun, 0.45) : this.tint);
    if (!d) return;
    this.sun.intensity = 0.4 + d.sunIntensity * 0.45;
    this.sky.intensity = 1 + d.ambient * 0.6;
    this.sky.color.set(mix("#8791c9", "#f3f1ff", d.day));
    const height = 4 + Math.max(0, Math.sin(d.elevation)) * 8;
    this.sun.position.set(5, height, 7);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    const aspect = w / h;
    const half = this.viewSize / 2;
    Object.assign(this.camera, {
      left: -half * aspect,
      right: half * aspect,
      top: half,
      bottom: -half,
    });
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
  }

  /** Applies a quality preset: resolution, anti-aliasing and shadows. */
  applyPreset(name: Preset) {
    const p = PRESETS[name];
    const shadowsChange = p.shadowMap > 0 !== this.renderer.shadowMap.enabled;
    this.preset = p;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, p.maxPixelRatio) * p.scale);
    this.renderer.shadowMap.enabled = p.shadowMap > 0;
    this.renderer.shadowMap.autoUpdate = p.liveShadows;
    this.renderer.shadowMap.needsUpdate = true;
    if (p.shadowMap && this.sun.shadow.mapSize.x !== p.shadowMap) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(p.shadowMap, p.shadowMap);
    }
    // Materials are compiled with or without shadows; turning them on or off recompiles them.
    if (shadowsChange) this.scene.traverse(recompile);
    this.buildComposer();
    this.resize();
  }

  /** Shadows that are not live are redrawn only when this is called (something moved). */
  refreshShadows() {
    if (!this.preset.liveShadows) this.renderer.shadowMap.needsUpdate = true;
  }

  /** True while the camera is still gliding to a new focus or zoom. */
  get gliding() {
    const zooming = this.zoomGoal !== null && Math.abs(this.zoomGoal - this.camera.zoom) > 0.002;
    return zooming || this.focus.distanceToSquared(this.focusGoal) > 1e-6;
  }

  private buildComposer() {
    this.composer?.dispose();
    this.composer = null;
    if (!this.post || this.preset.antialias === "none") return;
    const { clientWidth: w, clientHeight: h } = this.container;
    // MSAA happens in the render target; SMAA is a cheap pass over the finished picture.
    const target = new WebGLRenderTarget(w || 1, h || 1, {
      type: HalfFloatType,
      samples: this.preset.antialias === "msaa" ? 4 : 0,
    });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.preset.antialias === "smaa") composer.addPass(new SMAAPass());
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  zoom(delta: number) {
    if (this.zoomGoal !== null) return; // the camera is busy gliding
    this.camera.zoom = Math.min(2.5, Math.max(0.6, this.camera.zoom * (delta > 0 ? 0.9 : 1.1)));
    this.camera.updateProjectionMatrix();
  }

  /** Glides the camera to look closely at a point (e.g. the character), or back home with null. */
  setFocus(point: Vector3 | null, zoom = 2.2) {
    if (point && this.zoomGoal === null) this.zoomBefore = this.camera.zoom;
    this.focusGoal.copy(point ?? HOME);
    this.zoomGoal = point ? zoom : this.zoomBefore;
  }

  /** Frames a whole object (e.g. a room) so it just fits the window. */
  fitTo(object: Object3D, margin = 1.08) {
    const box = new Box3().setFromObject(object);
    const centre = box.getCenter(new Vector3());
    this.focus.copy(centre);
    this.focusGoal.copy(centre);
    this.placeCamera();
    this.camera.updateMatrixWorld();
    const view = this.camera.matrixWorldInverse;
    const projected = new Box3();
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z])
          projected.expandByPoint(new Vector3(x, y, z).applyMatrix4(view));
    const size = projected.getSize(new Vector3());
    const { clientWidth: w, clientHeight: h } = this.container;
    const aspect = w && h ? w / h : 1;
    this.viewSize = Math.max(size.y, size.x / aspect) * margin;
    this.resize();
  }

  private placeCamera() {
    this.camera.position.copy(this.focus).add(VIEW_OFFSET);
    this.camera.lookAt(this.focus);
  }

  /** Eases the camera towards its focus and zoom goals. */
  private glide() {
    if (this.focus.distanceToSquared(this.focusGoal) > 1e-6) {
      this.focus.lerp(this.focusGoal, 0.08);
      this.placeCamera();
    }
    if (this.zoomGoal === null) return;
    this.camera.zoom += (this.zoomGoal - this.camera.zoom) * 0.08;
    if (Math.abs(this.zoomGoal - this.camera.zoom) < 0.002) {
      this.camera.zoom = this.zoomGoal;
      if (this.focusGoal.equals(HOME)) this.zoomGoal = null;
    }
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.glide();
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /** Draws one frame and returns it as a picture, e.g. to keep on screen while drawing is off. */
  snapshot(): string {
    this.render();
    // PNG keeps the transparent background, so the backdrop shows through as before.
    return this.renderer.domElement.toDataURL("image/png");
  }

  /** Frees the GPU: the WebGL context is released, not just left idle. */
  dispose() {
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

function recompile(object: Object3D) {
  const material = (object as Mesh).material as Material | Material[] | undefined;
  if (!material) return;
  for (const m of Array.isArray(material) ? material : [material]) m.needsUpdate = true;
}
