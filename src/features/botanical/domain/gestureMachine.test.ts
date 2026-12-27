import { describe, expect, it } from "vitest";
import { createInitialGesture, transitionGesture } from "./gestureMachine";

describe("gestureMachine", () => {
  it("emits TAP_PULSE on quick release without drag", () => {
    const start = transitionGesture(createInitialGesture(), {
      type: "POINTER_DOWN",
      x: 100,
      y: 100,
      nowMs: 1000,
    });
    expect(start.next.state).toBe("POINTER_PENDING");
    expect(start.emitted).toBe("START_HOLD_TIMER");

    const up = transitionGesture(start.next, { type: "POINTER_UP", nowMs: 1120 });
    expect(up.emitted).toBe("TAP_PULSE");
    expect(up.next.state).toBe("IDLE");
  });

  it("cancels hold and transitions to ORBIT_DRAG when moved past 6px", () => {
    const start = transitionGesture(createInitialGesture(), {
      type: "POINTER_DOWN",
      x: 100,
      y: 100,
      nowMs: 1000,
    });
    const moved = transitionGesture(start.next, {
      type: "POINTER_MOVE",
      x: 112,
      y: 100,
    });
    expect(moved.next.state).toBe("ORBIT_DRAG");
    expect(moved.emitted).toBe("CANCEL_HOLD_TIMER");

    const timer = transitionGesture(moved.next, { type: "HOLD_TIMER", nowMs: 1400 });
    expect(timer.next.state).toBe("ORBIT_DRAG");
    expect(timer.emitted).toBe("NONE");
  });

  it("enters SHATTER_HOLD after stationary hold >= 250ms and exits on release", () => {
    const start = transitionGesture(createInitialGesture(), {
      type: "POINTER_DOWN",
      x: 50,
      y: 50,
      nowMs: 0,
    });
    const hold = transitionGesture(start.next, { type: "HOLD_TIMER", nowMs: 260 });
    expect(hold.next.state).toBe("SHATTER_HOLD");
    expect(hold.emitted).toBe("SHATTER_START");

    const release = transitionGesture(hold.next, { type: "POINTER_UP", nowMs: 900 });
    expect(release.next.state).toBe("IDLE");
    expect(release.emitted).toBe("SHATTER_END");
  });

  it("supports keyboard Space hold independently", () => {
    const down = transitionGesture(createInitialGesture(), { type: "SPACE_DOWN" });
    expect(down.next.state).toBe("SHATTER_HOLD");
    expect(down.emitted).toBe("SHATTER_START");

    const up = transitionGesture(down.next, { type: "SPACE_UP" });
    expect(up.next.state).toBe("IDLE");
    expect(up.emitted).toBe("SHATTER_END");
  });
});
