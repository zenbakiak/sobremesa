// Reading a public profile (PRD-17, docs/api.md): the person (GET /api/sobremesa/profiles/{id}), their published
// recipes (SDK), memories (GET /api/sobremesa/memories?author=) and favorites (…/profiles/{id}/favorites). The server
// components render each section's page; the favorites are read again in the browser, where the owner's session
// sees them even when hidden.

import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { ClientResponseError } from "pocketbase";
import type { FavoritesPage, MemoriesPage, PublicProfile } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";
import { fetchFavorites } from "./favorites";
import { PER_PAGE } from "./params";

/** A page of a section with its totals (the API's shape). */
export type SectionPage<T> = { items: T[]; page: number; totalPages: number; totalItems: number };

const isNotFound = (err: unknown) => err instanceof ClientResponseError && err.status === 404;
const empty = <T>(page: number): SectionPage<T> => ({ items: [], page, totalPages: 0, totalItems: 0 });

/** The person, or null when the id isn't a user (the page answers 404). Memoized per request: metadata and page
 *  share one fetch. Another error is thrown (the error page), so a person who exists never reads as missing. */
export const getProfile = cache((id: string) => cachedProfile(id));

/** One page of the person's published recipes, newest first. An error yields an empty page (its empty state).
 * With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getProfileRecipes = (id: string, page: number) =>
  publicRead(
    () => cachedRecipes(id, page),
    empty<RecipeCardData>(page),
    "profile: could not list the recipes",
    id,
  );

/** The address of a page of the person's published memories. */
export const memoriesPath = (id: string, page: number) =>
  `/api/sobremesa/memories?${new URLSearchParams({ author: id, page: String(page), limit: String(PER_PAGE.memories) })}`;

/** One page of the person's published memories, newest first. An error yields an empty page. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export async function getProfileMemories(
  id: string,
  page: number,
): Promise<SectionPage<MemoriesPage["items"][number]>> {
  return publicRead(
    async () => {
      const res = await cachedMemories(id, page);
      return { items: res.items, page, totalPages: res.totalPages ?? 0, totalItems: res.totalItems ?? 0 };
    },
    empty(page),
    "profile: could not list the memories",
    id,
  );
}

/** The first read, on the server (anonymous: hidden favorites come back `private`). An error yields an empty page.
 * With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getProfileFavorites = (id: string, page: number): Promise<FavoritesPage> =>
  publicRead(() => cachedFavorites(id, page), empty(page), "profile: could not list the favorites", id);

// Kept in the cache (PRD-22) under the person's tag. They throw on an error, which Next never keeps.

async function cachedProfile(id: string): Promise<PublicProfile | null> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.profile(id));
  try {
    return await serverPb().send<PublicProfile>(`/api/sobremesa/profiles/${encodeURIComponent(id)}`, {
      requestKey: null,
    });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

async function cachedRecipes(id: string, page: number): Promise<SectionPage<RecipeCardData>> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.profile(id), tags.recipes, tags.taxonomy);
  const client = serverPb();
  const res = await client.collection("recipes").getList<RecipeCardData>(page, PER_PAGE.recipes, {
    filter: client.filter('author = {:id} && status = "published"', { id }),
    sort: "-published_at",
    expand: "author,terms,terms.taxonomy",
    requestKey: null,
  });
  return { items: res.items, page: res.page, totalPages: res.totalPages, totalItems: res.totalItems };
}

async function cachedMemories(id: string, page: number) {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.profile(id), tags.notes, tags.media);
  return serverPb().send<MemoriesPage>(memoriesPath(id, page), { requestKey: null });
}

async function cachedFavorites(id: string, page: number) {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.profile(id), tags.recipes);
  return fetchFavorites(serverPb(), id, page);
}
