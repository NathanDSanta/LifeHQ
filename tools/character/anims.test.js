import { describe, expect, it } from "vitest";
import { boneFor } from "./anims.mjs";

describe("character tools", () => {
  it("maps animation bones onto the body's bones", () => {
    expect(boneFor("pelvis")).toBe("Avatar_Hips");
    expect(boneFor("spine_03")).toBe("Avatar_Spine2");
    expect(boneFor("upperarm_l")).toBe("Avatar_LeftArm");
    expect(boneFor("calf_r")).toBe("Avatar_RightLeg");
    expect(boneFor("index_02_r")).toBe("Avatar_RightHandIndex2");
    expect(boneFor("index_04_leaf_l")).toBeNull();
    expect(boneFor("root")).toBeNull();
  });
});
