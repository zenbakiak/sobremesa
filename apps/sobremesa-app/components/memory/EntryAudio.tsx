"use client";

import { useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "lucide-react";
import type { MemoryMedia } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatDuration, mediaSrc } from "./entry";

// The 12 decorative bars of the design (px 14, 30, 44, 22, 52, 28, 40, 24, 48, 18, 34, 20).
const BARS = [
  "h-3.5",
  "h-7.5",
  "h-11",
  "h-5.5",
  "h-13",
  "h-7",
  "h-10",
  "h-6",
  "h-12",
  "h-4.5",
  "h-8.5",
  "h-5",
];
/** On the card the first bars are blue, as drawn; in the viewer they follow what has played. */
const CARD_PLAYED = 5;

/** An audio memory: ▶, the bars and the length, read from the file's header. On the card ▶ is only a picture (the
 *  card opens the viewer); `large` (viewer): ▶ plays and pauses the file and the bars show how far it went. */
export function EntryAudio({ file, large }: { file: MemoryMedia | undefined; large?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(Number.NaN);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(0);
  if (!file) return null;

  const blue = large ? Math.round(played * BARS.length) : CARD_PLAYED;
  const circle =
    "inline-flex size-14 flex-none items-center justify-center rounded-full bg-cobalto text-crema";
  const icon = playing ? (
    <PauseIcon className="size-5.5 fill-current" />
  ) : (
    <PlayIcon className="size-5.5 fill-current" />
  );

  return (
    <div className="flex items-center gap-3">
      {large ? (
        <button
          type="button"
          aria-label={t(playing ? "album.pause" : "album.play")}
          onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
          className={cn(circle, "relative z-1 cursor-pointer focus-visible:outline-cobalto")}
        >
          <span aria-hidden>{icon}</span>
        </button>
      ) : (
        <span aria-hidden className={circle}>
          {icon}
        </span>
      )}
      <div aria-hidden className="flex h-14 min-w-0 flex-1 items-center gap-0.75 overflow-hidden">
        {BARS.map((h, i) => (
          <span key={i} className={cn("flex-1 rounded-xs", h, i < blue ? "bg-cobalto" : "bg-cafe/45")} />
        ))}
      </div>
      {formatDuration(duration) && (
        <span className="flex-none font-cuenta text-sm text-cafe">
          <span className="sr-only">{t("album.duration")} </span>
          {formatDuration(duration)}
        </span>
      )}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- the transcription is the memory's text, under it */}
      <audio
        ref={audio}
        src={mediaSrc(file.url)}
        preload="metadata"
        muted={!large}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setPlayed(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
      />
    </div>
  );
}
