import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { Media, Note, Recipe, User } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { getSpeechAudio, sectionAudio, type SectionAudio } from "@/features/voz/audio";
import { pb } from "@/lib/pb";
import type { ListState } from "../params";
import { PAGE_SIZE } from "../queries";
import type { ReviewKind } from "./params";

// Editors and admins see what is in review through the listRules of `recipes` and `notes`; an author only gets
// their own records back (and a 404 on someone else's), so the queue can't leak anything (docs/api.md).

/** A row of the queue: what was sent, by whom and when (its last change, which is the sending: in review only an
 *  editor may change it). */
export type QueueItem = Pick<
  Recipe,
  "id" | "collectionId" | "collectionName" | "title" | "cover" | "updated" | "author"
> & {
  expand?: { author?: Pick<User, "name" | "deleted"> };
};

const QUEUE_FIELDS =
  "id,collectionId,collectionName,title,cover,updated,author,expand.author.name,expand.author.deleted";
const IN_REVIEW = 'status = "in_review"';

/** In review, matching the search in the title or the author's name. */
export function queueFilter(q: string) {
  if (!q) return IN_REVIEW;
  return pb().filter(`${IN_REVIEW} && (title ~ {:q} || author.name ~ {:q})`, { q });
}

/** One page of the queue, the longest waiting first. */
export const queueQuery = (kind: ReviewKind, { q, page }: Pick<ListState, "q" | "page">) =>
  queryOptions({
    queryKey: ["moderation", kind, "queue", { q, page }],
    queryFn: () =>
      pb()
        .collection(kind)
        .getList<QueueItem>(page, PAGE_SIZE, {
          filter: queueFilter(q),
          sort: "updated",
          expand: "author",
          fields: QUEUE_FIELDS,
          requestKey: null,
        }),
    placeholderData: keepPreviousData, // keep the rows while the next search or page loads
  });

/** How many wait in review, for the tab's counter. */
export const queueCountQuery = (kind: ReviewKind) =>
  queryOptions({
    queryKey: ["moderation", kind, "count"],
    queryFn: () =>
      pb()
        .collection(kind)
        .getList(1, 1, { filter: IN_REVIEW, fields: "id", requestKey: null })
        .then((res) => res.totalItems),
  });

/** A recipe in review with the extra photos of its story (`media` of the recipe, in their order; editors see those
 *  of a draft too: the listRule of `media`, PRD-18). */
export type ReviewRecipeData = { recipe: RecipeCardData; media: Media[] };

/** A recipe as its public page shows it, plus the fields only its author and the editors see. */
export const reviewRecipeQuery = (id: string) =>
  queryOptions({
    queryKey: ["moderation", "recipes", "one", id],
    queryFn: async (): Promise<ReviewRecipeData> => {
      const [recipe, media] = await Promise.all([
        pb()
          .collection("recipes")
          .getOne<RecipeCardData>(id, { expand: "author,terms,terms.taxonomy", requestKey: null }),
        pb()
          .collection("media")
          .getFullList<Media>({
            filter: pb().filter("recipe = {:id}", { id }),
            sort: "sort,created",
            requestKey: null,
          }),
      ]);
      return { recipe, media };
    },
  });

export type ReviewNote = Note & { expand?: { author?: User; recipe?: Recipe } };
/** `audio`: the MP3 of each section read aloud (none while in review: the API rules keep its audio hidden). */
export type ReviewMemory = { note: ReviewNote; media: Media[]; audio: SectionAudio };

/** A memory with its author, the recipe it is about, its files and its voice. */
export const reviewMemoryQuery = (id: string) =>
  queryOptions({
    queryKey: ["moderation", "notes", "one", id],
    queryFn: async (): Promise<ReviewMemory> => {
      const [note, media, rows] = await Promise.all([
        pb().collection("notes").getOne<ReviewNote>(id, { expand: "author,recipe", requestKey: null }),
        pb()
          .collection("media")
          .getFullList<Media>({
            filter: pb().filter("note = {:id}", { id }),
            sort: "sort,created",
            requestKey: null,
          }),
        getSpeechAudio(pb(), "note", id),
      ]);
      return { note, media, audio: await sectionAudio(note, rows) };
    },
  });

/** Publishes: the server sets `published_at`, the slug if missing, and clears `review_note`. */
export function approve(kind: ReviewKind, id: string) {
  return pb().collection(kind).update(id, { status: "published" });
}

/** Returns to its author as a draft, with what to fix. */
export function sendBack(kind: ReviewKind, id: string, note: string) {
  return pb().collection(kind).update(id, { status: "draft", review_note: note });
}
