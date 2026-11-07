/** How many cards the coverflow shows on each side of the active one. */
export const SIDE_CARDS = 2;

/**
 * Signed distance from card `i` to the `active` one in a circular carousel of `n` cards: 0 is the card in front,
 * negative to its left, positive to its right; "far" beyond the visible side cards.
 */
export function slidePosition(i: number, active: number, n: number): number | "far" {
  const half = Math.floor(n / 2);
  const pos = ((((i - active + half) % n) + n) % n) - half;
  return Math.abs(pos) > SIDE_CARDS ? "far" : pos;
}

/** The next active index after moving `step` cards, wrapping around. */
export function moveActive(active: number, step: number, n: number) {
  return (((active + step) % n) + n) % n;
}

/** How far (px) a finger or the mouse must travel sideways to move one card; also the wheel's `deltaX` threshold. */
export const SWIPE_THRESHOLD = 40;

/** Cards a drag of (`dx`, `dy`) moves: dragging left shows the next one; short or mostly vertical drags move none. */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dy) > Math.abs(dx)) return 0;
  return dx < 0 ? 1 : -1;
}

/** A pause (ms) between wheel events that ends a gesture: a trackpad's inertia keeps the gesture going until it stops. */
export const WHEEL_GESTURE_GAP = 200;

/** Horizontal wheel of the current gesture: `acc` is the `deltaX` summed so far; `done` once it moved a card. */
export type WheelGesture = { acc: number; last: number; done: boolean };

export const NO_WHEEL: WheelGesture = { acc: 0, last: -Infinity, done: false };

/**
 * Feeds one wheel event to the gesture. Mostly vertical events return null: they're the page's scroll and must not
 * be prevented. Otherwise `step` is the cards to move: one per gesture, once the summed `deltaX` passes the threshold.
 */
export function wheelStep(g: WheelGesture, dx: number, dy: number, now: number) {
  if (Math.abs(dy) >= Math.abs(dx)) return null;
  const fresh = now - g.last > WHEEL_GESTURE_GAP;
  const done = !fresh && g.done;
  const acc = (fresh ? 0 : g.acc) + dx;
  const step = !done && Math.abs(acc) >= SWIPE_THRESHOLD ? Math.sign(acc) : 0;
  return { gesture: { acc, last: now, done: done || step !== 0 }, step };
}
