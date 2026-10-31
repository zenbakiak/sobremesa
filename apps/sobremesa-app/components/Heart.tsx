"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartIcon } from "lucide-react";
import type { Stats } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { like, statsQuery } from "@/lib/stats";
import { cn } from "@/lib/utils";

/** Heart toggle of a recipe, note or photo (`target`, lib/stats.ts) with its count. Loads after the page renders:
 *  until then it shows no hearts. The change shows at once and is undone, with a message, if the server refuses it. */
export function Heart({ target, className }: { target: string; className?: string }) {
  const queryClient = useQueryClient();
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
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <button
        type="button"
        aria-pressed={liked}
        aria-label={t("stats.like")}
        onClick={() => mutation.mutate(!liked)}
        className="inline-flex size-12 items-center justify-center rounded-full border border-cafe text-calendula transition-colors hover:bg-muted"
      >
        <HeartIcon aria-hidden className={cn("size-6", liked && "fill-current")} />
      </button>
      <span className="text-lg text-muted-foreground">{t("stats.likes", { n: likes })}</span>
      {mutation.isError && (
        <p role="alert" className="w-full text-base text-foreground">
          {t("stats.likeError")}
        </p>
      )}
    </div>
  );
}
