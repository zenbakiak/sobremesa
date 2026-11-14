"use client";

import { useRef, type PointerEvent } from "react";

/** How far (px) a press must travel sideways, and more than up or down, to count as a swipe. */
const SWIPE_PX = 40;

/** A sideways swipe or mouse drag → `onStep(1)` (leftwards, next image) or `onStep(-1)`. Spread `handlers` on the
 *  card: the press may start over its open button, which covers the image. `swiped()` says whether the gesture that
 *  just ended was a swipe, so the click that may follow it doesn't open the viewer; each new press clears it. */
export function useSwipe(onStep: ((step: number) => void) | undefined) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  return {
    swiped: () => swiped.current,
    handlers: {
      onPointerDown(e: PointerEvent) {
        swiped.current = false;
        start.current = onStep ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
      },
      onPointerUp(e: PointerEvent) {
        const s = start.current;
        start.current = null;
        if (!s || s.id !== e.pointerId || !onStep) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) <= Math.abs(e.clientY - s.y)) return;
        swiped.current = true;
        onStep(dx < 0 ? 1 : -1);
      },
      onPointerCancel() {
        start.current = null;
      },
    },
  };
}
