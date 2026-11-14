"use client";

import { useRef, type KeyboardEvent } from "react";
import type { MemoryMedia } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { mediaSrc, wrapIndex } from "./entry";

/** Photos or drawings of a memory (decision 10): the image at `index`, one dot per image when there are several,
 *  and its caption handwritten. Controlled, because the swipe is caught by the whole card (its open button covers
 *  the image). With a dot focused, ← and → move between images and stop there: they don't reach the viewer.
 *  `large` (viewer): the full file, not cropped, and each image's description under its caption. */
export function EntryPhotos({
  media,
  index,
  onIndex,
  drawing,
  large,
}: {
  media: MemoryMedia[];
  index: number;
  onIndex: (i: number) => void;
  drawing?: boolean;
  large?: boolean;
}) {
  const dots = useRef<(HTMLButtonElement | null)[]>([]);
  const n = media.length;
  const current = media[wrapIndex(index, n)];
  if (!current) return null;

  const keys = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const next = wrapIndex(index + step, n);
    onIndex(next);
    dots.current[next]?.focus();
  };

  return (
    <figure className="m-0 flex flex-col gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- PocketBase files and thumbs, not optimizable */}
      <img
        src={large ? mediaSrc(current.url) : mediaSrc(current.url, "600x400")}
        alt={current.alt}
        className={cn(
          "block w-full",
          large ? "h-auto" : "aspect-4/3",
          drawing ? "bg-crema object-contain" : "object-cover",
        )}
      />
      {n > 1 && (
        <div
          role="group"
          aria-label={t("album.images")}
          className="relative z-1 flex justify-center gap-1 self-center"
        >
          {media.map((m, i) => (
            <button
              key={m.id}
              ref={(el) => {
                dots.current[i] = el;
              }}
              type="button"
              aria-label={t("album.image", { n: i + 1, total: n })}
              aria-current={i === wrapIndex(index, n) ? "true" : undefined}
              onClick={() => onIndex(i)}
              onKeyDown={keys}
              className="group/dot flex size-6 cursor-pointer items-center justify-center rounded-full"
            >
              <span
                aria-hidden
                className="size-2 rounded-full border border-cafe group-aria-[current=true]/dot:bg-cafe"
              />
            </button>
          ))}
        </div>
      )}
      {(current.title || (large && current.description)) && (
        <figcaption className="flex flex-col gap-2">
          {current.title && (
            <span
              className={cn(
                "font-postal text-postal-tinta",
                large ? "text-3xl md:text-4xl" : "text-3xl",
                "leading-none md:leading-none",
              )}
            >
              {current.title}
            </span>
          )}
          {large && current.description && (
            <span className="font-receta text-lg leading-relaxed text-cafe">{current.description}</span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
