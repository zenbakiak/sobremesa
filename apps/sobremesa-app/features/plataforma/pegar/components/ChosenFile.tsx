"use client";

import { useEffect, useRef } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { PasteFile } from "../schema";

/** The one video or audio of a memory: its name, a player to check it (an object URL for a new file, released when it
 *  goes away), "Quitar el archivo" and any other action (`children`). */
export function ChosenFile({
  f,
  media,
  onRemove,
  children,
}: {
  f: PasteFile;
  media: "video" | "audio";
  onRemove: () => void;
  children?: React.ReactNode;
}) {
  const player = useRef<HTMLMediaElement>(null);
  useEffect(() => {
    if (!f.file || !player.current) return;
    const url = URL.createObjectURL(f.file);
    player.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [f.file]);
  const name = f.file?.name ?? f.stored?.file ?? "";
  const src = f.stored ? fileUrl(f.stored, f.stored.file) : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-background p-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-[1_1_12rem] truncate">{t("pegarRecuerdo.chosen", { name })}</p>
        {children}
        <Button type="button" variant="outline" onClick={onRemove}>
          <XIcon aria-hidden />
          {t("pegarRecuerdo.removeFile")}
        </Button>
      </div>
      {media === "video" ? (
        // A memory's own footage: no captions track to offer.
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video
          ref={(el) => void (player.current = el)}
          src={src}
          controls
          preload="metadata"
          className="max-h-72 w-full rounded-md"
        />
      ) : (
        // Its text is the transcription the person writes below.
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio
          ref={(el) => void (player.current = el)}
          src={src}
          controls
          preload="metadata"
          aria-label={t("pegarRecuerdo.listen")}
          className="w-full"
        />
      )}
    </div>
  );
}
