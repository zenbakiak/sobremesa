"use client";

import { useContext, useId, useState } from "react";
import { HeartIcon } from "lucide-react";
import type { MemoryItem } from "@sobremesa/shared";
import { useHeart } from "@/components/useHeart";
import { t, tn } from "@/lib/i18n";
import { noteTarget } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { ListPending } from "./list-pending";

/** ♥ of a memory (`notes/<id>`), seeded with what the list said. Its count shows in a balloon while the pointer is
 *  over it or it has focus, and is the button's description for screen readers. */
export function EntryHeart({ item, dark, large }: { item: MemoryItem; dark?: boolean; large?: boolean }) {
  const tipId = useId();
  const [tip, setTip] = useState(false);
  const pending = useContext(ListPending);
  const { liked, likes, toggle, mutation } = useHeart(
    noteTarget(item),
    { likes: item.stats.likes, liked: item.liked },
    !pending,
  );
  const on = () => setTip(true);
  const off = () => setTip(false);

  return (
    <span className="relative z-1 inline-flex">
      <button
        type="button"
        aria-pressed={liked}
        aria-label={t("stats.like")}
        aria-describedby={likes > 0 ? tipId : undefined}
        onClick={() => toggle(!liked)}
        onPointerEnter={on}
        onPointerLeave={off}
        onFocus={on}
        onBlur={off}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center rounded-full",
          large ? "size-11" : "size-9",
          dark ? "focus-visible:outline-crema" : "",
          liked ? (dark ? "text-crema" : "text-calendula") : dark ? "text-crema/70" : "text-entrada-apagado",
        )}
      >
        <HeartIcon aria-hidden className={cn("size-5", liked && "fill-current")} />
      </button>
      {likes > 0 && (
        <span
          id={tipId}
          role="tooltip"
          hidden={!tip}
          className="pointer-events-none absolute bottom-full left-1/2 z-2 mb-1 -translate-x-1/2 rounded-sm bg-tinta px-2 py-0.5 font-cuenta text-xs whitespace-nowrap text-crema not-italic"
        >
          {tn("stats.hearts", likes)}
        </span>
      )}
      {mutation.isError && (
        <span
          role="alert"
          className="absolute top-full right-0 z-2 mt-2 w-56 rounded-md border border-border bg-background p-2 text-sm text-foreground not-italic"
        >
          {t("stats.likeError")}
        </span>
      )}
    </span>
  );
}
