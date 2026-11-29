"use client";

import { useState } from "react";
import { PlayIcon } from "lucide-react";
import type { MemoryItem } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { embedThumb, formatDuration, mediaSrc } from "./entry";

/** A video memory (decision 11): an uploaded MP4 or a YouTube/Vimeo link. On the card, a still (the MP4's first
 *  frame, YouTube's thumbnail, or a brown box for Vimeo) with ▶ and, for files, their length; the whole card opens
 *  the viewer, so ▶ is only a picture. `large` (viewer): the player itself. */
export function EntryVideo({ item, large }: { item: MemoryItem; large?: boolean }) {
  const [duration, setDuration] = useState("");
  const file = item.media[0];
  const embed = item.embeds[0];
  const name = item.title || t("album.kind.video");

  if (large) {
    if (file)
      return (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- people's home videos have no caption files; the memory's text goes with it
        <video src={mediaSrc(file.url)} controls preload="metadata" className="aspect-video w-full bg-cafe" />
      );
    if (embed)
      return (
        <iframe
          src={embed.src}
          title={t("album.videoTitle", { title: name })}
          allow="fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          className="aspect-video w-full border-0 bg-cafe"
        />
      );
    return null;
  }

  const thumb = !file && embed ? embedThumb(embed) : null;
  return (
    <div className="pointer-events-none relative flex aspect-video items-center justify-center overflow-hidden bg-cafe">
      {file && (
        <video
          src={mediaSrc(file.url)}
          preload="metadata"
          muted
          playsInline
          aria-hidden
          tabIndex={-1}
          onLoadedMetadata={(e) => setDuration(formatDuration(e.currentTarget.duration))}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- YouTube's still, outside the image optimizer's hosts
        <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      <span
        aria-hidden
        className="relative inline-flex size-16 items-center justify-center rounded-full border-2 border-crema text-crema"
      >
        <PlayIcon className="size-6 fill-current" />
      </span>
      {duration && (
        <span className="absolute right-2 bottom-2 rounded-full bg-banda-velo px-2 py-0.5 font-cuenta text-sm text-white">
          <span className="sr-only">{t("album.duration")} </span>
          {duration}
        </span>
      )}
    </div>
  );
}
