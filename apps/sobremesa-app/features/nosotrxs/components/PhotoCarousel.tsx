"use client";

import type { StaticImageData } from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { PhotoButton } from "./PhotoButton";

/** The row of photos under the second paragraph (AboutUs.png): each takes 5/6 of the column, so the next one shows
 *  cut at the edge. It scrolls sideways with snap (touch, wheel, and Tab through the photos); on desktop, buttons
 *  move it a photo at a time while there is more than fits on that side. */
export function PhotoCarousel({
  photos,
  onOpen,
}: {
  photos: { src: StaticImageData; alt: string }[];
  onOpen: (index: number, button: HTMLButtonElement) => void;
}) {
  const row = useRef<HTMLUListElement>(null);
  const [room, setRoom] = useState({ prev: false, next: false });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setRoom({ prev: el.scrollLeft > 1, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // A photo's width plus the gap; the snap settles it on the next photo's edge.
  const move = (dir: number) => {
    const el = row.current;
    const photo = el?.firstElementChild;
    if (el && photo) el.scrollBy({ left: dir * photo.clientWidth });
  };

  return (
    <section aria-label={t("about.carousel")} className="flex flex-col gap-4">
      <ul
        ref={row}
        onScroll={measure}
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto motion-safe:scroll-smooth"
      >
        {photos.map((photo, i) => (
          <li key={photo.alt} className="w-5/6 shrink-0 snap-start">
            <PhotoButton
              photo={photo}
              sizes="(min-width: 64rem) 49rem, 83vw"
              className="aspect-4/3 w-full md:aspect-nosotrxs"
              onOpen={(button) => onOpen(i, button)}
            />
          </li>
        ))}
      </ul>
      {(room.prev || room.next) && (
        <div className="hidden justify-end gap-3 md:flex">
          <Button
            variant="outline"
            size="icon-lg"
            className="rounded-full"
            aria-label={t("about.previous")}
            disabled={!room.prev}
            onClick={() => move(-1)}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            className="rounded-full"
            aria-label={t("about.next")}
            disabled={!room.next}
            onClick={() => move(1)}
          >
            <ChevronRightIcon aria-hidden />
          </Button>
        </div>
      )}
    </section>
  );
}
