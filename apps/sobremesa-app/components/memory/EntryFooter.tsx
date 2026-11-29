"use client";

import Link from "next/link";
import {
  BookOpenIcon,
  FeatherIcon,
  ImageIcon,
  MicIcon,
  PencilIcon,
  QuoteIcon,
  VideoIcon,
  type LucideIcon,
} from "lucide-react";
import type { MemoryItem } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { profileHref } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import type { EntryKind } from "./entry";
import { EntryHeart } from "./EntryHeart";
import { EntrySave } from "./EntrySave";

const ICONS: Record<EntryKind, LucideIcon> = {
  memory: BookOpenIcon,
  story: BookOpenIcon,
  poem: FeatherIcon,
  quote: QuoteIcon,
  photo_set: ImageIcon,
  illustration_set: PencilIcon,
  video: VideoIcon,
  audio: MicIcon,
};

/** Foot of a card: "Del álbum de <receta>" (with `showAlbum`, in /memorias), the kind's icon and the signature, ♥
 *  and Guardar (not in a `preview`). The signature links to the profile of who uploaded it, whatever name it shows
 *  (PRD-17). The links and the buttons sit above the card's open button. `dark`: on the cobalt of a quote. */
export function EntryFooter({
  item,
  kind,
  showAlbum,
  dark,
  large,
  preview,
}: {
  item: MemoryItem;
  kind: EntryKind;
  showAlbum?: boolean;
  dark?: boolean;
  large?: boolean;
  preview?: boolean;
}) {
  const Icon = ICONS[kind];
  return (
    <footer
      className={cn(
        "mt-4 flex flex-col gap-1 border-t pt-2.5 text-sm italic",
        dark ? "border-crema/40 text-crema" : "border-border text-cafe",
      )}
    >
      {showAlbum && item.recipe.slug && (
        <Link
          href={`/recetas/${item.recipe.slug}/memorias`}
          className={cn(
            "relative z-1 self-start underline underline-offset-3",
            dark ? "text-crema focus-visible:outline-crema" : "text-cobalto",
          )}
        >
          {t("album.from", { recipe: item.recipe.title })}
        </Link>
      )}
      <div className={cn("flex items-center gap-2", large ? "min-h-11" : "min-h-9")}>
        <Icon role="img" aria-label={t(`album.kind.${kind}`)} className="size-4 flex-none" />
        <span className="min-w-0 flex-1">
          {item.author ? (
            <Link
              href={profileHref(item.author)}
              className={cn(
                "relative z-1 underline-offset-3 hover:underline",
                dark && "focus-visible:outline-crema",
              )}
            >
              {item.signature}
            </Link>
          ) : (
            item.signature
          )}
        </span>
        {!preview && (
          <>
            <EntryHeart item={item} dark={dark} large={large} />
            <EntrySave item={item} dark={dark} large={large} />
          </>
        )}
      </div>
    </footer>
  );
}
