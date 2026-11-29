"use client";

import { useEffect, useState } from "react";
import type { MemoryItem } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { noteTarget } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { entryDate, entryKind, entryTape, entryTilt, wrapIndex } from "./entry";
import { queueImpression } from "./impressions";
import { useReducedMotion } from "./useReducedMotion";
import { useSwipe } from "./useSwipe";
import { EntryContent } from "./EntryContent";
import { EntryFooter } from "./EntryFooter";

const BACKGROUNDS: Partial<Record<string, string>> = {
  memory: "bg-crema",
  story: "bg-crema",
  poem: "bg-receta-velo",
  quote: "bg-cobalto text-crema",
};

export type MemoryEntryProps = {
  item: MemoryItem;
  /** "Del álbum de <receta>" under the content, linking to that album (in /memorias, where albums mix). */
  showAlbum?: boolean;
  /** Opens the viewer. The whole card becomes its button; ♥, Guardar, the album link and the image dots stay on
   *  top. Without it (the viewer, /memorias/[slug]) the card opens nothing. */
  onOpen?: (item: MemoryItem) => void;
  /** The big card of the viewer and of /memorias/[slug]: the date with its year, whole text, players that play,
   *  no tilt and no tape. It doesn't count an impression (the viewer counts a view). */
  large?: boolean;
  /** A memory not published yet (the moderation preview): no ♥ and no Guardar, which only count for published ones. */
  preview?: boolean;
  className?: string;
};

/** A memory in an album ("Entrada", PRD-11 §5): pinned with tape and slightly tilted (from its id, so it doesn't
 *  move on reload; none with reduced motion), colored by kind. */
export function MemoryEntry({ item, showAlbum, onOpen, large, preview, className }: MemoryEntryProps) {
  const kind = entryKind(item);
  const reduced = useReducedMotion();
  const [image, setImage] = useState(0);
  const images = kind === "photo_set" || kind === "illustration_set" ? item.media.length : 0;
  const swipe = useSwipe(images > 1 ? (step) => setImage((i) => wrapIndex(i + step, images)) : undefined);
  const tilt = large || reduced ? 0 : entryTilt(item.id);
  const kindName = t(`album.kind.${kind}`);

  const target = noteTarget(item);
  useEffect(() => {
    if (!large) queueImpression(target);
  }, [target, large]);

  return (
    <article
      data-memory={item.id}
      style={tilt ? { rotate: `${tilt}deg` } : undefined}
      className={cn(
        "relative w-full border border-border text-left font-serif text-base text-tinta shadow-papel",
        BACKGROUNDS[kind] ?? "bg-papel",
        large ? "p-4.5 sm:p-8" : "p-4",
        images > 1 && "touch-pan-y",
        className,
      )}
      {...swipe.handlers}
    >
      {!large && (
        <span
          aria-hidden
          data-tape={entryTape(kind)}
          className={cn(
            "absolute -top-3.25 left-1/2 h-6.5 w-24 -translate-x-1/2 -rotate-3",
            entryTape(kind) === "orange" ? "bg-calendula/40" : "bg-cielo/55",
          )}
        />
      )}
      {onOpen && (
        <button
          type="button"
          data-entry-open={item.id}
          aria-label={t("album.open", { kind: kindName.toLowerCase(), signature: item.signature })}
          onClick={() => {
            if (!swipe.swiped()) onOpen(item);
          }}
          className={cn(
            "absolute inset-0 size-full cursor-zoom-in",
            kind === "quote" && "focus-visible:outline-crema",
          )}
        />
      )}
      <p className={cn("mb-3 text-sm italic", kind === "quote" ? "text-crema" : "text-cafe")}>
        <time dateTime={item.published_at.replace(" ", "T")}>{entryDate(item.published_at, large)}</time>
      </p>
      <EntryContent item={item} kind={kind} large={large} image={image} onImage={setImage} />
      <EntryFooter
        item={item}
        kind={kind}
        showAlbum={showAlbum}
        dark={kind === "quote"}
        large={large}
        preview={preview}
      />
    </article>
  );
}
