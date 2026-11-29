import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { Note, Recipe, RecipeStatus } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import type { ContentKind } from "./kinds";
import type { ListState } from "./params";

export const PAGE_SIZE = 25;

/** What a row of "Mis recetas" or "Mis memorias" shows (recipes and notes share these fields). A memory also brings
 *  its kind, the start of its text (quotes have no title) and its recipe, when that one is still published. */
export type MyItem = Pick<
  Recipe,
  "id" | "collectionId" | "collectionName" | "title" | "slug" | "cover" | "status" | "review_note" | "updated"
> &
  Partial<Pick<Note, "kind" | "body" | "recipe">> & { expand?: { recipe?: Pick<Recipe, "slug" | "title"> } };

const FIELDS = "id,collectionId,collectionName,title,slug,cover,status,review_note,updated";
const NOTE_FIELDS = `${FIELDS},kind,body:excerpt(120,true),recipe,expand.recipe.slug,expand.recipe.title`;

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
          ...(kind.collection === "notes" ? { expand: "recipe", fields: NOTE_FIELDS } : { fields: FIELDS }),
          requestKey: null,
        }),
    placeholderData: keepPreviousData, // keep the rows while the next search or page loads
  });

/** Moves a record to another status. The server decides which moves an author may make (403 otherwise). */
export function setStatus(kind: ContentKind, id: string, status: RecipeStatus) {
  return pb().collection(kind.collection).update<MyItem>(id, { status }, { fields: FIELDS });
}

/** A memory's recipe (its slug), to find its album form. */
export const memoryRecipeQuery = (id: string) =>
  queryOptions({
    queryKey: ["notes", "recipe", id],
    queryFn: () =>
      pb().collection("notes").getOne<Pick<MyItem, "id" | "recipe" | "expand">>(id, {
        expand: "recipe",
        fields: "id,recipe,expand.recipe.slug,expand.recipe.title",
        requestKey: null,
      }),
    retry: false,
  });
