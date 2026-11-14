"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Stats } from "@sobremesa/shared";
import { like, statsQuery } from "@/lib/stats";

/** How long what a list said is trusted before asking the server (the app's default staleTime). */
export const SEEDED_STALE = 60_000;

/** A target's hearts and whether the caller gave one, with a toggle that shows at once and is undone if the server
 *  refuses it. `seed` is what a list already said (likes and liked of a memory), so a card asks again only when the
 *  list didn't know (`liked` missing: read on the server, without the visitor's id). `enabled` = false holds that
 *  question while a list that will tell is on its way. */
export function useHeart(target: string, seed?: { likes: number; liked?: boolean }, enabled = true) {
  const queryClient = useQueryClient();
  const key = statsQuery(target).queryKey;
  const known = seed?.liked !== undefined;
  const { data } = useQuery({
    ...statsQuery(target),
    enabled,
    ...(known && {
      initialData: { impressions: 0, views: 0, likes: seed.likes, liked: !!seed.liked },
      staleTime: SEEDED_STALE,
    }),
  });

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

  return {
    liked: data?.liked ?? false,
    likes: data?.likes ?? seed?.likes ?? 0,
    toggle: (next: boolean) => mutation.mutate(next),
    mutation,
  };
}
