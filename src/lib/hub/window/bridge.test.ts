import { describe, expect, it } from "vitest";
import { EVENTS } from "./bridge";
import { EVENT as GRAPHICS_EVENT } from "../render/graphics";
import relay from "../../../../crates/lifehq-core/src/hub/relay.rs?raw";

/** The hub window lives in another process: the app only passes on events it lists. */
const list = (name: string) => {
  const body = relay.match(new RegExp(`pub const ${name}: \\[&str; \\d+\\] = \\[([^\\]]*)\\]`));
  return [...(body?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
};

describe("hub bridge events", () => {
  it("reach the hub window across processes", () => {
    expect(list("TO_HUB").sort()).toEqual(
      [EVENTS.musicState, GRAPHICS_EVENT, "lifehq://settings-changed"].sort(),
    );
  });

  it("reach the app from the hub window", () => {
    expect(list("TO_APP").sort()).toEqual(
      [
        EVENTS.open,
        EVENTS.vaultChanged,
        EVENTS.musicControl,
        EVENTS.musicAsk,
        "lifehq://settings-changed",
        "lifehq://window-wrote",
      ].sort(),
    );
  });
});
