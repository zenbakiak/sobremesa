"use client";

import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { NO_WHEEL, swipeStep, wheelStep } from "./coverflow";

/** Pixels per line of a wheel event in line mode (Firefox's Shift + wheel). */
const LINE_PX = 16;

/** How far (px) a pointer may wander and still click: past it, the press is a drag and its click opens nothing. */
const CLICK_SLOP = 8;

/**
 * Swipe, mouse drag and horizontal wheel or trackpad on the coverflow stage, each moving one card per gesture.
 * Spread the result on the stage: it listens there, so a drag that starts over an inert side card counts too.
 * A press that wanders past CLICK_SLOP is a drag: the pointer is captured then (so a plain click still lands on the
 * card link) and the click that ends it is swallowed, whether or not it moved a card. Keyboard and assistive-tech
 * clicks (`detail` 0) always go through: a touch swipe leaves no click to clear the flag.
 */
export function useCoverflowGestures(move: (step: number) => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const moved = useRef(false);

  // React's onWheel is passive: preventDefault (to keep the page from scrolling sideways) needs a native listener.
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    let gesture = NO_WHEEL;
    const onWheel = (e: WheelEvent) => {
      const k = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_PX : 1;
      const r = wheelStep(gesture, e.deltaX * k, e.deltaY * k, e.timeStamp);
      if (!r) return; // vertical: the page scrolls
      e.preventDefault();
      gesture = r.gesture;
      if (r.step) move(r.step);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [enabled, move]);

  const offset = (e: PointerEvent) => {
    const s = start.current;
    return s && s.id === e.pointerId ? swipeStep(e.clientX - s.x, e.clientY - s.y) : 0;
  };

  return {
    ref,
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (!enabled || (e.pointerType === "mouse" && e.button !== 0)) return;
      start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      moved.current = false;
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const s = start.current;
      if (moved.current || !s || s.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) <= CLICK_SLOP) return;
      moved.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      const step = offset(e);
      start.current = null;
      if (step) move(step);
    },
    onPointerCancel() {
      start.current = null; // the browser took the gesture over, e.g. to scroll the page
    },
    onClickCapture(e: MouseEvent) {
      if (!moved.current || e.detail === 0) return;
      moved.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onDragStart(e: MouseEvent) {
      e.preventDefault(); // no ghost image of the photo or the link while dragging
    },
  };
}
