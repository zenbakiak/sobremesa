import { queryOptions } from "@tanstack/react-query";
import type { Media, Note, Recipe } from "@sobremesa/shared";
import { pb } from "@/lib/pb";

/** The memory being edited, with the title of its recipe. Read fresh each time the editor mounts (a cached copy may
 *  predate its last saves) and then once to fill the form: later changes never overwrite it (a notice offers to
 *  reload). */
export const editorMemoryQuery = (id: string) =>
  queryOptions({
    queryKey: ["notes", "editor", id],
    queryFn: () => pb().collection("notes").getOne<Note>(id, { expand: "recipe", requestKey: null }),
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });

/** A recipe a memory can be about. */
export type RelatedRecipe = Pick<Recipe, "id" | "title">;

/** Recipes whose title has `q` that a memory of `authorId` can point to: published ones and their own (the
 *  createRule of `notes`). */
export const relatedRecipesQuery = (authorId: string, q: string) =>
  queryOptions({
    queryKey: ["recipes", "related", authorId, q],
    queryFn: async () =>
      (
        await pb()
          .collection("recipes")
          .getList<RelatedRecipe>(1, 8, {
            filter: pb().filter('(status = "published" || author = {:author}) && title ~ {:q}', {
              author: authorId,
              q,
            }),
            sort: "title",
            fields: "id,title",
            requestKey: null,
          })
      ).items,
    enabled: q !== "",
  });

/** The files of a memory, in their order. */
export const mediaQuery = (noteId: string) =>
  queryOptions({
    queryKey: ["media", noteId],
    queryFn: () =>
      pb()
        .collection("media")
        .getFullList<Media>({
          filter: pb().filter("note = {:note}", { note: noteId }),
          sort: "sort,created",
          requestKey: null,
        }),
  });

export function createMedia(noteId: string, file: File, sort: number) {
  return pb().collection("media").create<Media>({ note: noteId, file, sort }, { requestKey: null });
}

export function updateMedia(id: string, body: Partial<Pick<Media, "title" | "sort">>) {
  return pb().collection("media").update<Media>(id, body, { requestKey: null });
}

export function deleteMedia(id: string) {
  return pb().collection("media").delete(id, { requestKey: null });
}
