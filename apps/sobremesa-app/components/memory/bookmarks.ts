"use client";

// "Guardar en mi perfil" (PRD-11 §9): one `bookmarks` record per person and target. The server checks the target
// exists and can be seen; the list shows only one's own (API rules).

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import type { Bookmark } from "@sobremesa/shared";
import { SEEDED_STALE } from "@/components/useHeart";
import { pb } from "@/lib/pb";

/** The person's bookmark of `target`, or null. */
export async function findBookmark(user: string, target: string) {
  try {
    return await pb()
      .collection("bookmarks")
      .getFirstListItem<Bookmark>(pb().filter("user = {:user} && target = {:target}", { user, target }), {
        requestKey: null,
      });
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) return null;
    throw err;
  }
}

/** Saves (`saved` = true) or forgets `target`; forgetting what is not saved does nothing. */
export async function setBookmark(user: string, target: string, saved: boolean) {
  if (saved) {
    await pb().collection("bookmarks").create({ user, target }, { requestKey: null });
    return;
  }
  const found = await findBookmark(user, target);
  if (found) await pb().collection("bookmarks").delete(found.id, { requestKey: null });
}

export const bookmarkQuery = (user: string, target: string) =>
  queryOptions({
    queryKey: ["bookmarks", user, target],
    queryFn: async () => (await findBookmark(user, target)) !== null,
  });

/** Whether `user` saved `target` and a toggle that shows at once and is undone if the server refuses. `seed` is
 *  what the list already said (`saved` of the item), so a card asks again only when it didn't come. Without a user
 *  nothing is asked: the caller sends the person to sign in. `enabled` = false holds the question while a list that
 *  will tell is on its way. */
export function useBookmark(user: string | undefined, target: string, seed?: boolean, enabled = true) {
  const queryClient = useQueryClient();
  const key = bookmarkQuery(user ?? "", target).queryKey;
  const { data } = useQuery({
    ...bookmarkQuery(user ?? "", target),
    enabled: !!user && enabled,
    ...(seed !== undefined && { initialData: seed, staleTime: SEEDED_STALE }),
  });
  const mutation = useMutation({
    mutationFn: (next: boolean) => setBookmark(user!, target, next),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<boolean>(key);
      queryClient.setQueryData(key, next);
      return { before };
    },
    onError: (_err, _next, ctx) => queryClient.setQueryData(key, ctx?.before ?? false),
  });
  return { saved: !!user && (data ?? false), toggle: (next: boolean) => mutation.mutate(next), mutation };
}
