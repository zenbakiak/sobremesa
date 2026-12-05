// A person's favorites (GET /api/sobremesa/profiles/{id}/favorites), read on the server (queries.ts) and again in the
// browser with the viewer's session. Apart from queries.ts so its cached reads ('use cache') stay off the browser.
import { queryOptions } from "@tanstack/react-query";
import type PocketBase from "pocketbase";
import type { FavoritesPage } from "@sobremesa/shared";
import { pb } from "@/lib/pb";

/** The address of a page of the person's favorites. */
export const favoritesPath = (id: string, page: number) =>
  `/api/sobremesa/profiles/${encodeURIComponent(id)}/favorites?page=${page}`;

/** A page of favorites with `client` (its session decides whether hidden ones come back). */
export const fetchFavorites = (client: PocketBase, id: string, page: number) =>
  client.send<FavoritesPage>(favoritesPath(id, page), { requestKey: null });

/** The favorites in the browser, per session: the owner gets theirs even when they hid them. */
export const favoritesQuery = (id: string, page: number, viewer: string) =>
  queryOptions({
    queryKey: ["profiles", id, "favorites", page, viewer],
    queryFn: () => fetchFavorites(pb(), id, page),
  });
