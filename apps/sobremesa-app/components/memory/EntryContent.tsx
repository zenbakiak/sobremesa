"use client";

import { QuoteIcon } from "lucide-react";
import type { MemoryItem } from "@sobremesa/shared";
import { Markdown } from "@/components/Markdown";
import { cn } from "@/lib/utils";
import type { EntryKind } from "./entry";
import { EntryAudio } from "./EntryAudio";
import { EntryPhotos } from "./EntryPhotos";
import { EntryVideo } from "./EntryVideo";

/** On the card a long text is cut with a fade; the viewer shows it whole. */
const LONG = 400;

/** What a card shows between its date and its foot, by kind (docs/diseno/contexto/album-y-recuerdos.md): the
 *  images, the video or the audio, then the title and the text (Markdown); a quote is its words and who said them. */
export function EntryContent({
  item,
  kind,
  large,
  image,
  onImage,
}: {
  item: MemoryItem;
  kind: EntryKind;
  large?: boolean;
  image: number;
  onImage: (i: number) => void;
}) {
  if (kind === "quote")
    return (
      <>
        <QuoteIcon aria-hidden className="size-8" strokeWidth={1.5} />
        <blockquote className="mt-3 mb-2.5">
          <Markdown
            className={cn(
              "gap-3 font-titulo font-medium italic",
              large ? "text-3xl md:text-5xl" : "text-3xl md:text-3xl",
              "leading-tight md:leading-tight",
            )}
          >
            {item.body}
          </Markdown>
        </blockquote>
        {item.attribution && (
          <p className={cn("italic", large ? "text-lg md:text-xl" : "text-base")}>{item.attribution}</p>
        )}
      </>
    );

  const poem = kind === "poem";
  const long = !large && item.body.length > LONG;
  return (
    <>
      {(kind === "photo_set" || kind === "illustration_set") && (
        <EntryPhotos
          media={item.media}
          index={image}
          onIndex={onImage}
          drawing={kind === "illustration_set"}
          large={large}
        />
      )}
      {kind === "video" && <EntryVideo item={item} large={large} />}
      {kind === "audio" && <EntryAudio file={item.media[0]} large={large} />}
      {item.title && (
        <h3
          className={cn(
            "mt-3.5 font-titulo font-bold italic",
            large ? "text-3xl md:text-4xl" : "text-2xl",
            "leading-tight",
            kind === "audio" || kind === "video" ? "text-tinta" : "text-cafe",
            poem && "text-center",
          )}
        >
          {item.title}
        </h3>
      )}
      {item.body && (
        <Markdown
          className={cn(
            "mt-3 gap-3 text-cafe",
            large ? "text-lg md:text-xl" : "text-base md:text-base",
            "leading-relaxed md:leading-relaxed",
            poem ? "text-center whitespace-pre-line italic" : "font-receta",
            long && "max-h-72 overflow-hidden mask-b-from-60%",
          )}
        >
          {item.body}
        </Markdown>
      )}
      {poem && item.attribution && (
        <p className={cn("mt-3 text-center text-cafe italic", large ? "text-lg" : "text-base")}>
          {item.attribution}
        </p>
      )}
    </>
  );
}
