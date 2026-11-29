// "Pegar en el álbum" (PRD-11 §7): `media` only changes while its note is a draft, so the note is created (or
// updated) as a draft, its files are uploaded and only then is it sent to review. Tested in submit.test.ts.

import type { Media, Note } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { fileFieldOf, type PasteValues } from "./schema";
import { mediaFields, noteFields } from "./values";

/** What the server holds so far, kept between attempts: the note once it exists (and the `updated` of its last save
 *  here, to tell this page's saves from others'), its media, and the media made from each new file of the form (by
 *  its key). A failed attempt leaves the note in draft; the next one picks up here instead of creating it again. */
export type ServerState = {
  note?: string;
  updated?: string;
  media: Media[];
  uploaded: Record<string, Media>;
};

const options = { requestKey: null };

/** Saves `values` as a draft of the memory on `recipe` by `author`, uploads its new files (reporting `progress`
 *  as files done of the total) and sends it to review. Updates `server` as each step lands; rejects with the
 *  server's error at the first step that fails. */
export async function pasteMemory(
  values: PasteValues,
  ctx: { recipe: string; author: string },
  server: ServerState,
  progress: (done: number, total: number) => void = () => {},
) {
  const notes = pb().collection("notes");
  const media = pb().collection("media");
  const field = fileFieldOf(values.kind);
  const files = (field ? values[field] : []).map((f) => ({
    f,
    stored: f.stored?.id ?? server.uploaded[f.key]?.id,
  }));
  const keep = new Set(files.map(({ stored }) => stored));

  if (!server.note) {
    const note = await notes.create<Note>(
      { ...noteFields(values), recipe: ctx.recipe, author: ctx.author, status: "draft" },
      options,
    );
    server.note = note.id;
    server.updated = note.updated;
  } else {
    // Removed files go first: a video can't hold a file and a link at once.
    for (const m of server.media.filter((m) => !keep.has(m.id))) {
      await media.delete(m.id, options);
      server.media = server.media.filter((x) => x.id !== m.id);
    }
    server.updated = (await notes.update<Note>(server.note, noteFields(values), options)).updated;
  }

  const total = files.filter(({ stored }) => !stored).length;
  let done = 0;
  progress(done, total);
  for (const [sort, { f, stored }] of files.entries()) {
    if (!field) break;
    const meta = { ...mediaFields(field, f, values), sort };
    if (stored) {
      const was = server.media.find((m) => m.id === stored);
      if (was && (was.title !== meta.title || (was.alt ?? "") !== meta.alt || was.sort !== sort)) {
        Object.assign(was, await media.update<Media>(stored, meta, options));
      }
      continue;
    }
    const made = await media.create<Media>({ ...meta, note: server.note, file: f.file }, options);
    server.media.push(made);
    server.uploaded[f.key] = made;
    progress(++done, total);
  }

  server.updated = (await notes.update<Note>(server.note, { status: "in_review" }, options)).updated;
}
