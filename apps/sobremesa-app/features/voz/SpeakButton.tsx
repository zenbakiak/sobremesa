"use client";

import { PlayIcon, SquareIcon } from "lucide-react";
import { useEffect, useId } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { speak, stop, stopIf, usePlaying } from "./useSpeech";

/** ▶ "Escuchar <title>" that plays the section's MP3 (`src`), ■ "Detener" while it does. Nothing without an MP3 (the
 *  worker hasn't made it for the current text yet). Leaving the page stops its reading. */
export function SpeakButton({ title, src }: { title: string; src?: string }) {
  const key = useId();
  const playing = usePlaying();
  useEffect(() => () => stopIf(key), [key]);
  if (!src) return null;
  const on = playing === key;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={on ? t("voz.stop") : t("voz.listen", { title })}
      aria-pressed={on}
      data-speak
      onClick={() => (on ? stop() : speak(key, src))}
      className="shrink-0 not-italic"
    >
      {on ? <SquareIcon aria-hidden /> : <PlayIcon aria-hidden />}
    </Button>
  );
}
