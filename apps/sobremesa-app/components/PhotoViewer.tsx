"use client";

import Image, { type ImageProps } from "next/image";
import type { KeyboardEvent } from "react";
import { ArrowLeftIcon, ArrowRightIcon, XIcon } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { t } from "@/lib/i18n";

export type ViewerPhoto = { src: ImageProps["src"]; alt: string };

const control =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-crema/60 px-4 py-2 font-serif text-base font-medium text-crema focus-visible:outline-crema";

/** A photo in big over a dark veil, with its text for who can't see it, and arrows (and ← →) that go through every
 *  photo, round from the last to the first. `index` null keeps it closed. Closing hands focus to `onClosed`, which
 *  puts it back on the photo that opened it (the dialog has no trigger to return to). Same API as PRD-18's
 *  StoryViewer (another branch), so both can become this one. */
export function PhotoViewer({
  title,
  photos,
  index,
  onIndex,
  onClosed,
}: {
  title: string;
  photos: ViewerPhoto[];
  index: number | null;
  onIndex: (index: number | null) => void;
  onClosed: () => void;
}) {
  const photo = index === null ? null : photos[index];
  const go = (step: number) => index !== null && onIndex((index + step + photos.length) % photos.length);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
  };

  return (
    <Dialog open={!!photo} onOpenChange={(open) => !open && onIndex(null)}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-postal-velo"
        aria-describedby={undefined}
        onKeyDown={keys}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onClosed();
        }}
        className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-240 flex-col gap-3 rounded-none border-0 bg-transparent p-0 shadow-none sm:max-w-240"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div className="flex flex-none items-center justify-between gap-3 text-crema">
          <p className="font-serif text-base" aria-live="polite">
            {index !== null && t("photoViewer.position", { n: index + 1, total: photos.length })}
          </p>
          <DialogClose className={control}>
            <XIcon aria-hidden className="size-4" />
            {t("ui.close")}
          </DialogClose>
        </div>
        {photo && (
          <figure className="flex min-h-0 flex-auto flex-col gap-3">
            <div className="relative h-[65dvh] w-full">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 64rem) 60rem, 100vw"
                className="object-contain"
              />
            </div>
            {/* Its alt, shown; the image already says it to screen readers. */}
            <figcaption aria-hidden className="text-center font-cuenta text-lg text-crema">
              {photo.alt}
            </figcaption>
          </figure>
        )}
        {photos.length > 1 && (
          <div className="flex flex-none justify-between gap-3">
            <button type="button" className={control} onClick={() => go(-1)}>
              <ArrowLeftIcon aria-hidden className="size-4" />
              {t("photoViewer.prev")}
            </button>
            <button type="button" className={control} onClick={() => go(1)}>
              {t("photoViewer.next")}
              <ArrowRightIcon aria-hidden className="size-4" />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
