"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { STORY_VISIBLE, type StoryPhoto } from "../story";
import { StoryViewer } from "./StoryViewer";

/** The frames of RecipeDetailV4.png, in turn: a square a little low, a tall one, a square. The photo fills its frame
 *  (object-cover), whatever its own shape. */
const FRAMES = [
  "aspect-square w-56 md:mt-10 md:w-80",
  "aspect-3/4 w-52 md:w-75",
  "aspect-square w-56 md:mt-8 md:w-82",
];

/** The first photos of the story in a row (sideways scroll on phones); each opens the viewer, which goes through all
 *  of them. */
export function StoryPhotos({ title, photos }: { title: string; photos: StoryPhoto[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef(0);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <>
      <ul
        aria-label={t("story.photos")}
        className="-mx-5 flex snap-x items-start gap-6 overflow-x-auto px-5 pb-2 md:mx-0 md:justify-center md:gap-16 md:px-0 lg:gap-32"
      >
        {photos.slice(0, STORY_VISIBLE).map((photo, i) => (
          <li key={photo.key} className={cn("relative shrink-0 snap-center", FRAMES[i])}>
            <button
              ref={(el) => {
                thumbs.current[i] = el;
              }}
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                opener.current = i;
                setOpen(i);
              }}
              className="absolute inset-0 block cursor-zoom-in"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 48rem) 21rem, 14rem"
                className="object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      <StoryViewer
        title={title}
        photos={photos}
        index={open}
        onIndex={setOpen}
        onClosed={() => thumbs.current[opener.current]?.focus()}
      />
    </>
  );
}
