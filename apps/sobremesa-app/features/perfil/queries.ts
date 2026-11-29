// Reading a public profile (PRD-17, docs/api.md): the person (GET /api/sobremesa/profiles/{id}), their published
// recipes (SDK), memories (GET /api/sobremesa/memories?author=) and favorites (…/profiles/{id}/favorites). The server
// components render each section's page; the favorites are read again in the browser, where the owner's session
// sees them even when hidden.

import { cache } from "react";
import { queryOptions } from "@tanstack/react-query";
import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import type { FavoritesPage, MemoriesPage, PublicProfile } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { pb, serverPb } from "@/lib/pb";
import { PER_PAGE } from "./params";

/** A page of a section with its totals (the API's shape). */
export type SectionPage<T> = { items: T[]; page: number; totalPages: number; totalItems: number };

const isNotFound = (err: unknown) => err instanceof ClientResponseError && err.status === 404;

const empty = <T>(page: number): SectionPage<T> => ({ items: [], page, totalPages: 0, totalItems: 0 });

/** The person, or null when the id isn't a user (the page answers 404). Memoized per request: metadata and page
 *  share one fetch. Another error is thrown (the error page), so a person who exists never reads as missing. */
export const getProfile = cache(async (id: string): Promise<PublicProfile | null> => {
  try {
    return await serverPb().send<PublicProfile>(`/api/sobremesa/profiles/${encodeURIComponent(id)}`, {
      requestKey: null,
    });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
});

/** One page of the person's published recipes, newest first. An error yields an empty page (its empty state). */
export async function getProfileRecipes(id: string, page: number): Promise<SectionPage<RecipeCardData>> {
  const client = serverPb();
  try {
    const res = await client.collection("recipes").getList<RecipeCardData>(page, PER_PAGE.recipes, {
      filter: client.filter('author = {:id} && status = "published"', { id }),
      sort: "-published_at",
      expand: "author,terms",
      requestKey: null,
    });
    return { items: res.items, page: res.page, totalPages: res.totalPages, totalItems: res.totalItems };
  } catch (err) {
    console.error("profile: could not list the recipes", id, err);
    return empty(page);
  }
}

/** The address of a page of the person's published memories. */
export const memoriesPath = (id: string, page: number) =>
  `/api/sobremesa/memories?${new URLSearchParams({ author: id, page: String(page), limit: String(PER_PAGE.memories) })}`;

/** One page of the person's published memories, newest first. An error yields an empty page. */
export async function getProfileMemories(
  id: string,
  page: number,
): Promise<SectionPage<MemoriesPage["items"][number]>> {
  try {
    const res = await serverPb().send<MemoriesPage>(memoriesPath(id, page), { requestKey: null });
    return { items: res.items, page, totalPages: res.totalPages ?? 0, totalItems: res.totalItems ?? 0 };
  } catch (err) {
    console.error("profile: could not list the memories", id, err);
    return empty(page);
  }
}

/** The address of a page of the person's favorites. */
export const favoritesPath = (id: string, page: number) =>
  `/api/sobremesa/profiles/${encodeURIComponent(id)}/favorites?page=${page}`;

/** A page of favorites with `client` (its session decides whether hidden ones come back). */
export const fetchFavorites = (client: PocketBase, id: string, page: number) =>
  client.send<FavoritesPage>(favoritesPath(id, page), { requestKey: null });

/** The first read, on the server (anonymous: hidden favorites come back `private`). An error yields an empty page. */
export async function getProfileFavorites(id: string, page: number): Promise<FavoritesPage> {
  try {
    return await fetchFavorites(serverPb(), id, page);
  } catch (err) {
    console.error("profile: could not list the favorites", id, err);
    return empty(page);
  }
}

/** The favorites in the browser, per session: the owner gets theirs even when they hid them. */
export const favoritesQuery = (id: string, page: number, viewer: string) =>
  queryOptions({
    queryKey: ["profiles", id, "favorites", page, viewer],
    queryFn: () => fetchFavorites(pb(), id, page),
  });
