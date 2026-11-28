// Home hero slides (PRD-14): how each one enters (its `preset`, played with anime.js by HeroCarousel) and when the
// carousel moves on. Pure, so the rules are tested without a browser (slides.test.ts).

import type { HeroPreset, HeroSlide } from "@sobremesa/shared";

/** Length of every transition, in ms. */
export const TRANSITION_MS = 900;
/** What a slide stays on screen when its `duration` is missing or under the server's minimum. */
export const DEFAULT_DURATION_MS = 5000;
const MIN_DURATION_MS = 1000;

/** anime.js `animate` params: [from, to] per property. */
export type Tween = Record<string, [string | number, string | number]>;

/** How a slide enters: `tween` over TRANSITION_MS with `ease`, and `hold` (ken-burns' slow zoom) over the whole time
 *  the slide is on screen (slideDuration). */
export type Entrance = { tween: Tween; ease: string; hold?: Tween };

const fade: Tween = { opacity: [0, 1] };
const out = (tween: Tween): Entrance => ({ tween, ease: "outQuad" });

const entrances: Record<HeroPreset, Entrance> = {
  fade: out(fade),
  "slide-left": out({ translateX: ["100%", "0%"] }),
  "slide-right": out({ translateX: ["-100%", "0%"] }),
  "slide-up": out({ translateY: ["100%", "0%"] }),
  "slide-down": out({ translateY: ["-100%", "0%"] }),
  zoom: out({ ...fade, scale: [1.15, 1] }),
  "zoom-out": out({ ...fade, scale: [0.85, 1] }),
  "ken-burns": { ...out(fade), hold: { scale: [1, 1.08] } },
  blur: out({ ...fade, filter: ["blur(16px)", "blur(0px)"] }),
  // anime.js interpolates the numbers and writes them with the units of the end value: every one needs its %.
  wipe: out({ clipPath: ["inset(0% 100% 0% 0%)", "inset(0% 0% 0% 0%)"] }),
  circle: out({ clipPath: ["circle(0% at 50% 50%)", "circle(150% at 50% 50%)"] }),
  // The hero sets the perspective (Hero.tsx).
  flip: out({ rotateY: ["90deg", "0deg"] }),
  rise: { tween: { ...fade, translateY: ["12%", "0%"] }, ease: "outBack(1.4)" },
};

/** The values the entering slide animates; anything the server didn't send or this web doesn't know fades. */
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
