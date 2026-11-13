"use client";

import { useCallback, useState, type KeyboardEvent } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { moveActive, slidePosition } from "../coverflow";
import { useCoverflowGestures } from "../useCoverflowGestures";
import { RecipeCard, type RecipeCardData } from "@/components/RecipeCard";

const VEILS = { 1: "light", 2: "dark" } as const;

const arrow =
  "rounded-full border-cafe/40 bg-background/80 text-cafe lg:absolute lg:top-1/2 lg:z-10 lg:-translate-y-1/2";

/**
 * "Sabores que cuentan historias" (Figma 247:115816): a circular coverflow, the active card in front.
 * Plain CSS positions (globals.css .coverflow-*) rather than embla: the cards overlap and change size, which a
 * scroll-based carousel can't do without re-implementing the layout in JS. Cards out of front are inert, so
 * Tab reaches the active card and the two buttons; with a button focused, the arrow keys also move it.
 * Swipe, mouse drag and the horizontal wheel or trackpad move it too (useCoverflowGestures).
 */
export function RecipeCarousel({ recipes, label }: { recipes: RecipeCardData[]; label: string }) {
  const [active, setActive] = useState(0);
  const n = recipes.length;
  const move = useCallback((step: number) => setActive((a) => moveActive(a, step, n)), [n]);
  const gestures = useCoverflowGestures(move, n > 1);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") move(-1);
    if (e.key === "ArrowRight") move(1);
  };

  return (
    <div
      role="group"
      aria-roledescription={t("carousel.role")}
      aria-label={label}
      className="relative w-full"
    >
      <div className="coverflow-stage" aria-live="polite" {...gestures}>
        {recipes.map((recipe, i) => {
          const pos = slidePosition(i, active, n);
          return (
            <div
              key={recipe.id}
              role="group"
              aria-roledescription={t("carousel.slide")}
              aria-label={t("carousel.position", { n: i + 1, total: n })}
              className="coverflow-slide"
              data-pos={pos}
              inert={pos !== 0}
            >
              <RecipeCard
                recipe={recipe}
                featured={pos === 0}
                veil={pos === "far" || pos === 0 ? "none" : VEILS[Math.abs(pos) as 1 | 2]}
                sizes="(min-width: 64rem) 434px, 85vw"
              />
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <div className="mt-6 flex justify-center gap-4 lg:mt-0">
          <Button
            variant="outline"
            size="icon-lg"
            className={cn(arrow, "lg:left-6")}
            onClick={() => move(-1)}
            onKeyDown={keys}
            aria-label={t("carousel.previous")}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            className={cn(arrow, "lg:right-6")}
            onClick={() => move(1)}
            onKeyDown={keys}
            aria-label={t("carousel.next")}
          >
            <ChevronRightIcon aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
