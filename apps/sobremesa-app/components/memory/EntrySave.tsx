"use client";

import { useContext } from "react";
import { useRouter } from "next/navigation";
import { BookmarkIcon } from "lucide-react";
import type { MemoryItem } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { noteTarget } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { useBookmark } from "./bookmarks";
import { ListPending } from "./list-pending";

/** "Guardar en mi perfil": saves the memory in `bookmarks`. Without a session it goes to sign in and back to the
 *  address shown now (the viewer's /memorias/<slug> when it is open). */
export function EntrySave({ item, dark, large }: { item: MemoryItem; dark?: boolean; large?: boolean }) {
  const session = useSession();
  const router = useRouter();
  const pending = useContext(ListPending);
  const { saved, toggle, mutation } = useBookmark(session?.id, noteTarget(item), item.saved, !pending);

  const click = () => {
    if (session === undefined) return; // the session is still being read
    if (session) return toggle(!saved);
    const here = `${window.location.pathname}${window.location.search}`;
    router.push(`/entrar?next=${encodeURIComponent(here)}`);
  };

  return (
    <span className="relative z-1 inline-flex">
      <button
        type="button"
        aria-pressed={saved}
        aria-label={t("album.save")}
        onClick={click}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center rounded-full",
          large ? "size-11" : "size-9",
          dark ? "focus-visible:outline-crema" : "",
          saved ? (dark ? "text-crema" : "text-cobalto") : dark ? "text-crema/70" : "text-entrada-apagado",
        )}
      >
        <BookmarkIcon aria-hidden className={cn("size-5", saved && "fill-current")} />
      </button>
      {mutation.isError && (
        <span
          role="alert"
          className="absolute top-full right-0 z-2 mt-2 w-56 rounded-md border border-border bg-background p-2 text-sm text-foreground not-italic"
        >
          {t("album.saveError")}
        </span>
      )}
    </span>
  );
}
