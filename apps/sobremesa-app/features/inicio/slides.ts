// Home hero slides (PRD-14): how each one enters (its `preset`, played with anime.js by HeroCarousel) and when the
// carousel moves on. Pure, so the rules are tested without a browser (slides.test.ts).

import type { HeroPreset, HeroSlide } from "@sobremesa/shared";

/** Length of every transition, in ms. */
export const TRANSITION_MS = 900;
/** What a slide stays on screen when its `duration` is missing or under the server's minimum. */
export const DEFAULT_DURATION_MS = 5000;
const MIN_DURATION_MS = 1000;

/** The values the entering slide animates from and to, as anime.js `animate` params ([from, to] per property). */
export type Entrance = Record<string, [string | number, string | number]>;

const entrances: Record<HeroPreset, Entrance> = {
  fade: { opacity: [0, 1] },
  "slide-left": { translateX: ["100%", "0%"] },
  "slide-up": { translateY: ["100%", "0%"] },
  zoom: { opacity: [0, 1], scale: [1.15, 1] },
  blur: { opacity: [0, 1], filter: ["blur(16px)", "blur(0px)"] },
};

/** The entrance of `preset`; anything the server didn't send or this web doesn't know fades. */
export function entranceFor(preset: string | undefined): Entrance {
  return Object.hasOwn(entrances, preset ?? "") ? entrances[preset as HeroPreset] : entrances.fade;
}

/** The slide after `index`, back to the first after the last. */
export function nextIndex(index: number, count: number) {
  return count > 0 ? (index + 1) % count : 0;
}

/** How long `slide` stays on screen before the next one enters. */
export function slideDuration(slide: Pick<HeroSlide, "duration">) {
  const ms = slide.duration;
  return Number.isFinite(ms) && ms >= MIN_DURATION_MS ? ms : DEFAULT_DURATION_MS;
}
