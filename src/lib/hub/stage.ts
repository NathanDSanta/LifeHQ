import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  PCFSoftShadowMap,
  SRGBColorSpace,
  Scene,
  WebGLRenderer,
} from "three";

/**
 * The renderer, scene, lights and isometric camera. Rendering runs on the GPU
 * through WebGL; shadows and tone mapping give the rooms their soft look.
 */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera();
  readonly renderer: WebGLRenderer;
  readonly sun = new DirectionalLight("#ffffff", 1.6);
  readonly sky = new HemisphereLight("#dfe6ff", "#2a2440", 1.1);
  /** How many metres of the room fit vertically on screen. */
  viewSize = 11;

  constructor(private container: HTMLElement) {
    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Classic isometric view from the open corner, looking at the two back walls.
    this.camera.position.set(12, 12, 12);
    this.camera.lookAt(0, 0.6, 0);
    this.camera.near = 0.1;
    this.camera.far = 100;

    this.sun.position.set(5, 10, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 8;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun, this.sky);
    this.resize();
  }

  setTint(color: string) {
    this.sun.color.set(color);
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
  }

  zoom(delta: number) {
    this.camera.zoom = Math.min(2.5, Math.max(0.6, this.camera.zoom * (delta > 0 ? 0.9 : 1.1)));
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
