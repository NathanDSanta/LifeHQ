import { clock, elapsed, pause, phase, wake, type Running } from "./timer";

const MIN = 60_000;
const run = (over: Partial<Running> = {}): Running => ({
  title: "Read",
  started: "",
  spent: 0,
  since: 0,
  rhythm: "none",
  seen: 0,
  ...over,
});

describe("the timer", () => {
  it("counts only while it runs", () => {
    const paused = pause(run(), 10 * MIN);
    expect(elapsed(paused, 50 * MIN)).toBe(10 * MIN);
    expect(elapsed({ ...paused, since: 50 * MIN }, 55 * MIN)).toBe(15 * MIN);
  });
  it("alternates work and breaks, and doesn't count the breaks", () => {
    const at = (m: number) => phase(run({ rhythm: "25" }), m * MIN);
    expect(at(24)).toMatchObject({ resting: false, left: MIN, turn: 0, worked: 24 * MIN });
    expect(at(27)).toMatchObject({ resting: true, left: 3 * MIN, turn: 1, worked: 25 * MIN });
    expect(at(31)).toMatchObject({ resting: false, turn: 2, worked: 26 * MIN });
    expect(phase(run(), 90 * MIN)).toMatchObject({ left: null, worked: 90 * MIN });
  });
  it("stops at the last moment it was seen, when the computer slept", () => {
    const { run: woken, slept } = wake(run({ seen: 20 * MIN }), 300 * MIN);
    expect(slept).toBe(true);
    expect(elapsed(woken, 300 * MIN)).toBe(20 * MIN);
    expect(wake(run({ seen: 20 * MIN }), 21 * MIN).slept).toBe(false);
  });
  it("reads like a clock", () => {
    expect(clock(247_000)).toBe("4:07");
    expect(clock(3_847_000)).toBe("1:04:07");
  });
});
