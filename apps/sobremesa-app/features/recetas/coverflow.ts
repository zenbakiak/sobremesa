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
