"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartIcon } from "lucide-react";
import { useId } from "react";
import type { Stats } from "@sobremesa/shared";
import { Badge } from "@/components/ui/badge";
import { t, tn } from "@/lib/i18n";
import { formatCount, like, statsQuery } from "@/lib/stats";
import { cn } from "@/lib/utils";

/** Heart toggle of a recipe, note or photo (`target`, lib/stats.ts) with its count in a badge on its corner, cut
 *  short ("1.2k"), that a screen reader hears in full ("1234 corazones") as the button's description. Loads after the page renders: until then, and at zero, there
 *  is no badge. The change shows at once and is undone, with a message, if the server refuses it. */
export function Heart({ target, className }: { target: string; className?: string }) {
  const queryClient = useQueryClient();
  const countId = useId();
  const key = statsQuery(target).queryKey;
  const { data } = useQuery(statsQuery(target));
  const liked = data?.liked ?? false;
  const likes = data?.likes ?? 0;

  const mutation = useMutation({
    mutationFn: (next: boolean) => like(target, next),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<Stats>(key);
      queryClient.setQueryData<Stats>(key, (s) => ({
        impressions: s?.impressions ?? 0,
        views: s?.views ?? 0,
        likes: Math.max(0, (s?.likes ?? 0) + (next ? 1 : -1)),
        liked: next,
      }));
      return { before };
    },
    onError: (_err, _next, ctx) => queryClient.setQueryData(key, ctx?.before),
    onSuccess: (res) =>
      queryClient.setQueryData<Stats>(key, (s) => ({ impressions: 0, views: 0, ...s, ...res })),
  });

  return (
    <div className={cn("relative", className)}>
      <div className="relative">
        <button
          type="button"
          aria-pressed={liked}
          aria-label={t("stats.like")}
          aria-describedby={likes > 0 ? countId : undefined}
          onClick={() => mutation.mutate(!liked)}
          className="inline-flex size-12 items-center justify-center rounded-full border border-cafe text-calendula transition-colors hover:bg-muted"
        >
          <HeartIcon aria-hidden className={cn("size-6", liked && "fill-current")} />
        </button>
        {likes > 0 && (
          <>
            <Badge aria-hidden className="pointer-events-none absolute -top-1.5 -right-2">
              {formatCount(likes)}
            </Badge>
            {/* Read once, as the button's description: hidden, so it is not read again on its own. */}
            <span id={countId} hidden>
              {tn("stats.hearts", likes)}
            </span>
          </>
        )}
      </div>
      {mutation.isError && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-2 w-64 rounded-md border border-border bg-background p-2 text-base text-foreground"
        >
          {t("stats.likeError")}
        </p>
      )}
    </div>
  );
}
