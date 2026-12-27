import { MOTION } from "@/lib/motion";

export type GestureState =
  | "IDLE"
  | "POINTER_PENDING"
  | "ORBIT_DRAG"
  | "TAP_PULSE"
  | "SHATTER_HOLD";

export interface GestureContext {
  state: GestureState;
  downX: number;
  downY: number;
  downTimeMs: number;
  spaceHeld: boolean;
}

export type GestureEvent =
  | { type: "POINTER_DOWN"; x: number; y: number; nowMs: number }
  | { type: "POINTER_MOVE"; x: number; y: number }
  | { type: "HOLD_TIMER"; nowMs: number }
  | { type: "POINTER_UP"; nowMs: number }
  | { type: "SPACE_DOWN" }
  | { type: "SPACE_UP" };

export interface GestureResult {
  next: GestureContext;
  emitted: "NONE" | "START_HOLD_TIMER" | "CANCEL_HOLD_TIMER" | "TAP_PULSE" | "SHATTER_START" | "SHATTER_END";
}

export function createInitialGesture(): GestureContext {
  return {
    state: "IDLE",
    downX: 0,
    downY: 0,
    downTimeMs: 0,
    spaceHeld: false,
  };
}

export function transitionGesture(ctx: GestureContext, event: GestureEvent): GestureResult {
  switch (event.type) {
    case "POINTER_DOWN": {
      return {
        next: {
          ...ctx,
          state: "POINTER_PENDING",
          downX: event.x,
          downY: event.y,
          downTimeMs: event.nowMs,
        },
        emitted: "START_HOLD_TIMER",
      };
    }

    case "POINTER_MOVE": {
      if (ctx.state === "POINTER_PENDING") {
        const dist = Math.hypot(event.x - ctx.downX, event.y - ctx.downY);
        if (dist > MOTION.DRAG_THRESHOLD_PX) {
          return {
            next: { ...ctx, state: "ORBIT_DRAG" },
            emitted: "CANCEL_HOLD_TIMER",
          };
        }
      }
      return { next: ctx, emitted: "NONE" };
    }

    case "HOLD_TIMER": {
      if (ctx.state === "POINTER_PENDING" && event.nowMs - ctx.downTimeMs >= MOTION.HOLD_DELAY_MS) {
        return {
          next: { ...ctx, state: "SHATTER_HOLD" },
          emitted: "SHATTER_START",
        };
      }
      return { next: ctx, emitted: "NONE" };
    }

    case "POINTER_UP": {
      if (ctx.state === "POINTER_PENDING") {
        const elapsed = event.nowMs - ctx.downTimeMs;
        if (elapsed < MOTION.TAP_MAX_MS) {
          return {
            next: { ...ctx, state: "IDLE" },
            emitted: "TAP_PULSE",
          };
        }
        return {
          next: { ...ctx, state: "IDLE" },
          emitted: "CANCEL_HOLD_TIMER",
        };
      }

      if (ctx.state === "SHATTER_HOLD") {
        return {
          next: { ...ctx, state: ctx.spaceHeld ? "SHATTER_HOLD" : "IDLE" },
          emitted: ctx.spaceHeld ? "NONE" : "SHATTER_END",
        };
      }

      if (ctx.state === "ORBIT_DRAG") {
        return {
          next: { ...ctx, state: "IDLE" },
          emitted: "NONE",
        };
      }

      return { next: ctx, emitted: "NONE" };
    }

    case "SPACE_DOWN": {
      if (ctx.spaceHeld) return { next: ctx, emitted: "NONE" };
      return {
        next: { ...ctx, spaceHeld: true, state: "SHATTER_HOLD" },
        emitted: "SHATTER_START",
      };
    }

    case "SPACE_UP": {
      if (!ctx.spaceHeld) return { next: ctx, emitted: "NONE" };
      return {
        next: { ...ctx, spaceHeld: false, state: "IDLE" },
        emitted: "SHATTER_END",
      };
    }
  }
}
