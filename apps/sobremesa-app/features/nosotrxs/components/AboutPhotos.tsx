"use client";

import { useRef, useState } from "react";
import { PhotoViewer } from "@/components/PhotoViewer";
import { t } from "@/lib/i18n";
import type { AboutPhoto } from "../photos";
import { PhotoButton } from "./PhotoButton";
import { PhotoCarousel } from "./PhotoCarousel";

/** The photos of /nosotrxs and what goes between them: the main photo, `children` (the second paragraph) and the
 *  carousel. Any of them opens the viewer, which goes through all of them, main first; closing it puts focus back on
 *  the photo that opened it. */
export function AboutPhotos({
  main,
  carousel,
  children,
}: {
  main: AboutPhoto;
  carousel: AboutPhoto[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const photos = [main, ...carousel].map((p) => ({ src: p.src, alt: t(p.alt) }));
  const show = (index: number, button: HTMLButtonElement) => {
    opener.current = button;
    setOpen(index);
  };

  return (
    <>
      <PhotoButton
        photo={photos[0]!}
        sizes="(min-width: 64rem) 58rem, 100vw"
        className="aspect-3/2 w-full"
        onOpen={(button) => show(0, button)}
      />
      {children}
      <PhotoCarousel photos={photos.slice(1)} onOpen={(i, button) => show(i + 1, button)} />
      <PhotoViewer
        title={t("about.photos")}
        photos={photos}
        index={open}
        onIndex={setOpen}
        onClosed={() => opener.current?.focus()}
      />
    </>
  );
}
