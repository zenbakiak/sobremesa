"use client";

import { useRouter } from "next/navigation";
import { BookmarkIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import posthog from "posthog-js";
import { cn } from "@/lib/utils";
import { useBookmark } from "./memory/bookmarks";

/** "Guardar en mi perfil" for a recipe (`target`, lib/stats.ts), beside its ♥ and in the same style (PRD-11 §9).
 *  Without a session it goes to sign in and back here. The change shows at once and is undone, with a message, if
 *  the server refuses it. */
export function SaveButton({ target, className }: { target: string; className?: string }) {
  const session = useSession();
  const router = useRouter();
  const { saved, toggle, mutation } = useBookmark(session?.id, target);

  const click = () => {
    if (session === undefined) return; // the session is still being read
    if (session) {
      posthog.capture("bookmark_toggled", { saved: !saved });
      return toggle(!saved);
    }
    router.push(`/entrar?next=${encodeURIComponent(window.location.pathname)}`);
  };

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={t("album.save")}
        onClick={click}
        className="inline-flex size-12 items-center justify-center rounded-full border border-cafe text-cobalto transition-colors hover:bg-muted"
      >
        <BookmarkIcon aria-hidden className={cn("size-6", saved && "fill-current")} />
      </button>
      {mutation.isError && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-2 w-64 rounded-md border border-border bg-background p-2 text-base text-foreground"
        >
          {t("album.saveError")}
        </p>
      )}
    </div>
  );
}
