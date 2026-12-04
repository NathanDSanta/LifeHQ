import { Box3, Vector3 } from "three";
import { Avatar } from "./avatar";
import { CHOICES, DEFAULT_LOOK, normalizeLook, randomLook, type AvatarLook } from "./look";
import { JOINTS, blendPose, poseFor, walkPose, type Activity } from "./pose";
import { shade } from "./face";
import { PRESETS } from "./presets";

// jsdom has no 2D canvas; the face decal simply stays blank in tests.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("avatar look", () => {
  it("keeps valid choices and colours", () => {
    const look = normalizeLook({ body: "male", hair: "afro", topColor: "#123abc", height: 0.7 });
    expect(look.body).toBe("male");
    expect(look.hair).toBe("afro");
    expect(look.topColor).toBe("#123abc");
    expect(look.height).toBe(0.7);
  });

  it("upgrades looks saved by the first version", () => {
    const old = normalizeLook({ eyes: "lashes", extra: "beard", face: "wide", height: 1.05 });
    expect(old.eyes).toBe("round");
    expect(old.makeup).toBe("eyeliner");
    expect(old.facialHair).toBe("beard");
    expect(old.face).toBe("round");
    expect(old.height).toBeCloseTo(0.75);
  });

  it("replaces unknown options, broken colours and wild heights with defaults", () => {
    const look = normalizeLook({ hair: "wig", skin: "red", height: 9, jaw: -3 });
    expect(look.hair).toBe(DEFAULT_LOOK.hair);
    expect(look.skin).toBe(DEFAULT_LOOK.skin);
    expect(look.height).toBe(1);
    expect(look.jaw).toBe(0);
    expect(normalizeLook(null)).toEqual(DEFAULT_LOOK);
  });

  it("makes random looks that are always valid", () => {
    for (let i = 0; i < 20; i++) {
      const look = randomLook();
      expect(normalizeLook(look)).toEqual(look);
    }
  });

  it("has presets that are complete, valid looks", () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(6);
    for (const p of PRESETS) expect(normalizeLook(p.look)).toEqual(p.look);
  });

  it("shades colours lighter and darker", () => {
    expect(shade("#808080", -0.5)).toBe("#404040");
    expect(shade("#000000", 1)).toBe("#ffffff");
  });
});

describe("poses", () => {
  const activities: Activity[] = [
    "idle",
    "walk",
    "sit",
    "lie",
    "read",
    "play",
    "wave",
    "dance",
    "stretch",
    "look",
  ];

  it("gives finite rotations for every activity", () => {
    for (const activity of activities) {
      const pose = poseFor({ activity, t: 3.7, since: 0.8, phase: 1.3, beat: 0.5 });
      for (const r of Object.values(pose.joints))
        r.forEach((v) => expect(Number.isFinite(v)).toBe(true));
    }
  });

  it("swings the legs in opposite directions while walking", () => {
    const pose = walkPose(Math.PI / 2);
    expect(pose.joints.hipL![0]).toBeCloseTo(-pose.joints.hipR![0]);
    expect(pose.joints.shoulderL![0]).toBeCloseTo(-pose.joints.shoulderR![0]);
  });

  it("puts the thighs level when sitting and lays the body flat on a bed", () => {
    const sit = poseFor({ activity: "sit", t: 0, since: 0, phase: 0 });
    expect(sit.joints.hipL![0]).toBeCloseTo(-Math.PI / 2);
    expect(poseFor({ activity: "lie", t: 0, since: 0, phase: 0 }).pitch).toBeCloseTo(-Math.PI / 2);
  });

  it("reads and plays while seated, thighs level", () => {
    for (const activity of ["read", "play"] as const) {
      const pose = poseFor({ activity, t: 1, since: 1, phase: 0 });
      expect(pose.joints.hipL![0]).toBeCloseTo(-Math.PI / 2, 1);
    }
  });

  it("blends part of the way between two poses", () => {
    const a = { joints: {}, lift: 0, pitch: 0 };
    const b = { joints: { head: [1, 0, 0] as [number, number, number] }, lift: 1, pitch: 0 };
    const mid = blendPose(a, b, 0.5);
    expect(mid.lift).toBe(0.5);
    expect(mid.joints.head).toEqual([0.5, 0, 0]);
    expect(Object.keys(mid.joints)).toHaveLength(JOINTS.length);
  });
});

describe("built-in character", () => {
  it("builds every option without errors", () => {
    for (const [field, options] of Object.entries(CHOICES)) {
      for (const option of options) {
        const look = { ...DEFAULT_LOOK, [field]: option } as AvatarLook;
        expect(() => new Avatar(look)).not.toThrow();
      }
    }
  }, 60_000); // about a hundred full characters

  it("stands about 1.6 m tall with its feet on the floor", () => {
    const avatar = new Avatar(DEFAULT_LOOK);
    const box = new Box3().setFromObject(avatar.root);
    const size = box.getSize(new Vector3());
    expect(size.y).toBeGreaterThan(1.4);
    expect(size.y).toBeLessThan(1.9);
    expect(box.min.y).toBeGreaterThan(-0.05);
    expect(box.min.y).toBeLessThan(0.05);
  });

  it("grows with the height slider", () => {
    const tall = (height: number) =>
      new Box3().setFromObject(new Avatar({ ...DEFAULT_LOOK, height }).root).max.y;
    expect(tall(1)).toBeGreaterThan(tall(0) + 0.1);
  });

  it("knows where its head and feet are, for the creator camera", () => {
    const avatar = new Avatar(DEFAULT_LOOK);
    const head = avatar.partPosition("head").y;
    expect(head).toBeGreaterThan(1.3);
    expect(avatar.partPosition("feet").y).toBeLessThan(0.2);
    expect(avatar.partPosition("chest").y).toBeLessThan(head);
  });
});
