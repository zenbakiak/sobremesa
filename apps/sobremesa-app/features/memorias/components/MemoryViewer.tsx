"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeftIcon, ArrowRightIcon, XIcon } from "lucide-react";
import type { MemoryItem } from "@sobremesa/shared";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { t } from "@/lib/i18n";
import { noteTarget, track } from "@/lib/stats";
import { useMemoryUrl } from "../useMemoryUrl";
import { MemoryEntry } from "@/components/memory/MemoryEntry";

export type MemoryViewerProps = {
  /** The memory shown; null keeps the viewer closed. */
  item: MemoryItem | null;
  /** Closing (Esc, "Cerrar", the veil, or the browser's Back). */
  onClose: () => void;
  /** "Más reciente" and ←; without it the button is disabled (the first memory of the list). */
  onPrev?: () => void;
  /** "Anterior en el tiempo" and →; without it the button is disabled. The parent may load the next page first. */
  onNext?: () => void;
  /** "Del álbum de <receta>" on the card, as in /memorias. */
  showAlbum?: boolean;
};

const control =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-crema/60 px-4 py-2 font-serif text-base font-medium text-crema focus-visible:outline-crema disabled:cursor-default disabled:opacity-40";

/** A memory in big over a dark veil (PRD-11 §6). While open the address is /memorias/<slug>, to share it; closing
 *  brings back the page's address and puts focus on the card of the memory shown last. ← and → move between
 *  memories, except inside the image dots, which use them for their images, and inside players and fields. */
export function MemoryViewer({ item, onClose, onPrev, onNext, showAlbum }: MemoryViewerProps) {
  const close = useMemoryUrl(item?.slug ?? null, onClose);
  const shown = useRef<string | null>(null);
  // What stays on screen while the dialog fades out, after the parent has set `item` to null.
  const [last, setLast] = useState(item);
  if (item && item !== last) setLast(item);

  const id = item?.id;
  useEffect(() => {
    if (!id) return;
    shown.current = id;
    track("view", [noteTarget({ id })]);
  }, [id]);

  const keys = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (el.closest("video, audio, iframe, input, textarea, select")) return;
    if (e.key === "ArrowLeft" && onPrev) onPrev();
    else if (e.key === "ArrowRight" && onNext) onNext();
  };

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-postal-velo"
        aria-describedby={undefined}
        onKeyDown={keys}
        onCloseAutoFocus={(e) => {
          const card = document.querySelector<HTMLElement>(`[data-entry-open="${shown.current}"]`);
          if (card) {
            e.preventDefault();
            card.focus();
          }
        }}
        className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-180 flex-col gap-3 rounded-none border-0 bg-transparent p-0 shadow-none sm:max-h-[calc(100dvh-4rem)] sm:max-w-180"
      >
        <DialogTitle className="sr-only">{t("album.viewer")}</DialogTitle>
        <div className="flex flex-none justify-end">
          <DialogClose className={control}>
            <XIcon aria-hidden className="size-4" />
            {t("ui.close")}
          </DialogClose>
        </div>
        <div className="min-h-0 flex-auto overflow-y-auto">
          {last && <MemoryEntry key={last.id} item={last} showAlbum={showAlbum} large />}
        </div>
        <div className="flex flex-none justify-between gap-3">
          <button type="button" className={control} disabled={!onPrev} onClick={onPrev}>
            <ArrowLeftIcon aria-hidden className="size-4" />
            {t("album.newer")}
          </button>
          <button type="button" className={control} disabled={!onNext} onClick={onNext}>
            {t("album.older")}
            <ArrowRightIcon aria-hidden className="size-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
