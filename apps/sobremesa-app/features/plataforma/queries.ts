import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { Recipe, RecipeStatus } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import type { ContentKind } from "./kinds";
import type { ListState } from "./params";

export const PAGE_SIZE = 25;

/** What a row of "Mis recetas" or "Mis memorias" shows (recipes and notes share these fields). */
export type MyItem = Pick<
  Recipe,
  "id" | "collectionId" | "collectionName" | "title" | "slug" | "cover" | "status" | "review_note" | "updated"
>;

const FIELDS = "id,collectionId,collectionName,title,slug,cover,status,review_note,updated";

/** The person's own records, in any status, filtered by title and status. */
export function myListFilter(authorId: string, { q, status }: ListState) {
  const parts = ["author = {:author}"];
  if (q) parts.push("title ~ {:q}");
  if (status) parts.push("status = {:status}");
  return pb().filter(parts.join(" && "), { author: authorId, q, status });
}

/** One page of the person's recipes or memories, most recently changed first. */
export const myListQuery = (kind: ContentKind, authorId: string, state: ListState) =>
  queryOptions({
    queryKey: [kind.collection, "mine", authorId, state],
    queryFn: () =>
      pb()
        .collection(kind.collection)
        .getList<MyItem>(state.page, PAGE_SIZE, {
          filter: myListFilter(authorId, state),
          sort: "-updated",
          fields: FIELDS,
          requestKey: null,
        }),
    placeholderData: keepPreviousData, // keep the rows while the next search or page loads
  });

/** Moves a record to another status. The server decides which moves an author may make (403 otherwise). */
export function setStatus(kind: ContentKind, id: string, status: RecipeStatus) {
  return pb().collection(kind.collection).update<MyItem>(id, { status }, { fields: FIELDS });
}
