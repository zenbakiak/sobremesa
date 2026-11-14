import { queryOptions } from "@tanstack/react-query";
import type { Media, Note } from "@sobremesa/shared";
import { pb } from "@/lib/pb";

/** The memory being edited. Read fresh when the editor mounts and then used once to fill the form: later changes
 *  never overwrite it (a notice offers to reload). */
export const pasteNoteQuery = (id: string) =>
  queryOptions({
    queryKey: ["notes", "paste", id],
    queryFn: () => pb().collection("notes").getOne<Note>(id, { requestKey: null }),
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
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
