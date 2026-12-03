import { Mesh, PlaneGeometry, ShadowMaterial } from "three";
import { Character } from "./character";
import { Pet } from "./pet";
import { Stage } from "./stage";
import type { Box2 } from "./movement";

const AREA: Box2 = { minX: -1.6, maxX: 1.6, minZ: -1, maxZ: 1 };

/** A tiny scene with only the character and pet, drawn on a transparent window. */
export class CompanionScene {
  private stage: Stage;
  private character = new Character();
  private pet = new Pet();
  private frame = 0;
  private last = performance.now();
  private wait = 1;

  constructor(container: HTMLElement, color: string) {
    this.stage = new Stage(container);
    this.stage.viewSize = 4.2;
    this.stage.resize();
    const ground = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: 0.25 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.character.setColor(color);
    this.character.pos = { x: 0, z: 0 };
    this.stage.scene.add(ground, this.character.root, this.pet.root);
    this.frame = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.wander(dt);
    this.character.update(dt, now, AREA, []);
    this.pet.update(dt, now, this.character.pos, AREA, []);
    this.stage.render();
  };

  private wander(dt: number) {
    if (this.character.walking) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 3 + Math.random() * 5;
    this.character.walkTo({
      x: AREA.minX + Math.random() * (AREA.maxX - AREA.minX),
      z: AREA.minZ + Math.random() * (AREA.maxZ - AREA.minZ),
    });
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.stage.dispose();
  }
}
