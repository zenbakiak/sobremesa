"use client";

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import Image from "next/image";
import { type JSAnimation, animate } from "animejs";
import { PauseIcon, PlayIcon } from "lucide-react";
import { useReducedMotion } from "@/components/memory/useReducedMotion";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TRANSITION_MS, entranceFor, nextIndex, slideDuration } from "../slides";
import { ParallaxPhoto } from "./ParallaxPhoto";
import { useHeroParallax } from "./useHeroParallax";

/** A slide ready to show: its photo's URL and its content already rendered on the server (SlideContent). */
export type CarouselSlide = {
  id: string;
  image: string;
  preset: string;
  duration: number;
  content: ReactNode;
};

/** The hero's slides (PRD-14), stacked over the whole hero: each one stays its `duration`, then the next enters over
 *  it with its preset's animation (anime.js); `ken-burns` also zooms in slowly while it is on screen. With reduced
 *  motion they change by a plain cut. With NEXT_PUBLIC_HERO_PARALLAX and WebGPU, each photo also gets depth and
 *  parallax (ParallaxPhoto) inside its layer, so the entrances still move it as a whole. A button pauses the
 *  rotation (WCAG 2.2.2: anything that moves on its own for more than 5 s can be stopped). */
export function HeroCarousel({ slides }: { slides: CarouselSlide[] }) {
  const [state, setState] = useState<{ current: number; previous?: number }>({ current: 0 });
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const parallax = useHeroParallax(reduced);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  // Each layer's slow zoom (ken-burns). It isn't undone when the next slide enters, which may leave it in sight
  // (slide, wipe…), but the next time its own slide enters.
  const holds = useRef<(JSAnimation | undefined)[]>([]);
  // A live refresh may bring fewer slides than the one on screen.
  const current = state.current < slides.length ? state.current : 0;
  const previous = state.previous;
  const count = slides.length;
  const duration = slideDuration(slides[current]);

  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setTimeout(
      () => setState({ current: nextIndex(current, count), previous: current }),
      duration,
    );
    return () => clearTimeout(timer);
  }, [current, count, duration, paused]);

  const show = useEffectEvent((index: number, entering: boolean) => {
    const layer = layers.current[index];
    if (!layer || reduced) return; // a cut
    const { tween, ease, hold } = entranceFor(slides[index].preset);
    holds.current[index]?.revert();
    holds.current[index] = hold
      ? animate(layer, { ...hold, duration: slideDuration(slides[index]), ease: "linear" })
      : undefined;
    return entering ? animate(layer, { ...tween, duration: TRANSITION_MS, ease }) : undefined;
  });

  useEffect(() => {
    // The first slide is there from the start: it doesn't enter, but it does zoom.
    const animation = show(current, previous !== undefined);
    // Interrupted or done, the slide ends in its final state; the next entrance starts from clean styles.
    return () => void animation?.revert();
  }, [current, previous]);

  useEffect(() => {
    const running = holds.current;
    return () => running.forEach((hold) => hold?.revert());
  }, []);

  return (
    <>
      {slides.map((slide, i) => {
        const shown = i === current || i === previous;
        return (
          <div
            key={slide.id}
            ref={(el) => {
              layers.current[i] = el;
            }}
            data-slide={i === current ? "current" : undefined}
            aria-hidden={i !== current || undefined}
            inert={i !== current}
            className={cn(
              "absolute inset-0 flex items-center justify-center px-5 py-12",
              i === current ? "z-20" : i === previous ? "z-10" : "z-0",
              !shown && "invisible",
            )}
          >
            <Image
              src={slide.image}
              alt=""
              fill
              sizes="100vw"
              preload={i === 0}
              loading={i === 0 ? undefined : "eager"}
              className="object-cover"
            />
            {parallax && <ParallaxPhoto src={slide.image} />}
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative flex w-full justify-center">{slide.content}</div>
          </div>
        );
      })}
      {count > 1 && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="absolute right-4 bottom-4 z-30 rounded-full bg-black/40 p-2 text-white md:right-6 md:bottom-6"
        >
          {paused ? (
            <PlayIcon aria-hidden className="size-5" />
          ) : (
            <PauseIcon aria-hidden className="size-5" />
          )}
          <span className="sr-only">{t("home.heroPause")}</span>
        </button>
      )}
    </>
  );
}
