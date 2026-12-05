// /plataforma/guardados (PRD-11 §9): a page of the person's bookmarks or hearts, then their records by id with the
// SDK. Whatever is no longer published (or can't be read any more) is left out. Tested in queries.test.ts.

import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { Bookmark, Media, MemoryItem, MyLikesPage, Stats } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { pb } from "@/lib/pb";
import { type NoteRecord, toMemoryItem } from "../memory-item";
import { PAGE_SIZE } from "../queries";
import type { SavedState, SavedType } from "./params";

export type SavedPage =
  | { type: "recipes"; items: RecipeCardData[]; totalPages: number }
  | { type: "notes"; items: MemoryItem[]; totalPages: number };

/** The records of `ids` that came back published, in the order of `ids`. */
export function inOrder<T extends { id: string; status: string }>(ids: string[], records: T[]) {
  const byId = new Map(records.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is T => r?.status === "published");
}

/** `field = id1 || field = id2 …`, escaped. */
function anyOf(field: string, values: string[]) {
  const params = Object.fromEntries(values.map((v, i) => [`v${i}`, v]));
  return pb().filter(values.map((_, i) => `${field} = {:v${i}}`).join(" || "), params);
}

/** One page of ids: bookmarks by their target's prefix, newest first; hearts from GET likes/mine. */
async function pageIds(user: string, { tab, type, page }: SavedState) {
  if (tab === "hearts") {
    const res = await pb().send<MyLikesPage>(`/api/sobremesa/likes/mine?type=${type}&page=${page}`, {
      requestKey: null,
    });
    return { ids: res.items.map((item) => item.id), totalPages: res.totalPages };
  }
  const res = await pb()
    .collection("bookmarks")
    .getList<Bookmark>(page, PAGE_SIZE, {
      filter: pb().filter("user = {:user} && target ~ {:prefix}", { user, prefix: `${type}/%` }),
      sort: "-created",
      fields: "target",
      requestKey: null,
    });
  return { ids: res.items.map((b) => b.target.slice(type.length + 1)), totalPages: res.totalPages };
}

async function loadRecipes(ids: string[]) {
  if (!ids.length) return [];
  const records = await pb()
    .collection("recipes")
    .getFullList<RecipeCardData>({
      filter: `status = "published" && (${anyOf("id", ids)})`,
      expand: "author,terms,terms.taxonomy",
      requestKey: null,
    });
  return inOrder(ids, records);
}

/** Published memories of published recipes, as the album's cards, with their counts, ♥ and Guardar in a batch
 *  (one request each instead of one per card). */
async function loadMemories(user: string, ids: string[], saved: boolean) {
  if (!ids.length) return [];
  const notes = inOrder(
    ids,
    await pb()
      .collection("notes")
      .getFullList<NoteRecord>({
        filter: `status = "published" && recipe.status = "published" && (${anyOf("id", ids)})`,
        expand: "author,recipe",
        requestKey: null,
      }),
  );
  if (!notes.length) return [];
  const shown = notes.map((n) => n.id);
  const targets = shown.map((id) => `notes/${id}`);
  const [media, stats, bookmarks] = await Promise.all([
    pb()
      .collection("media")
      .getFullList<Media>({ filter: anyOf("note", shown), sort: "sort,created", requestKey: null }),
    pb().send<Record<string, Stats>>(
      `/api/sobremesa/stats?targets=${encodeURIComponent(targets.join(","))}`,
      {
        requestKey: null,
      },
    ),
    saved
      ? null
      : pb()
          .collection("bookmarks")
          .getFullList<Bookmark>({
            filter: `${pb().filter("user = {:user}", { user })} && (${anyOf("target", targets)})`,
            fields: "target",
            requestKey: null,
          }),
  ]);
  const savedTargets = new Set(bookmarks?.map((b) => b.target));
  return notes.map((note) => {
    const target = `notes/${note.id}`;
    const s = stats[target];
    return toMemoryItem(
      note,
      media.filter((m) => m.note === note.id),
      {
        stats: { likes: s?.likes ?? 0, views: s?.views ?? 0 },
        liked: s?.liked ?? false,
        saved: saved || savedTargets.has(target),
      },
    );
  });
}

/** A page of Guardados or Corazones. A page may hold fewer than 25 cards: what was unpublished is dropped. */
export const savedPageQuery = (user: string, state: SavedState) =>
  queryOptions({
    queryKey: ["saved", user, state],
    queryFn: async (): Promise<SavedPage> => {
      const { ids, totalPages } = await pageIds(user, state);
      const type: SavedType = state.type;
      return type === "recipes"
        ? { type, items: await loadRecipes(ids), totalPages }
        : { type, items: await loadMemories(user, ids, state.tab === "saved"), totalPages };
    },
    placeholderData: keepPreviousData,
  });
