import { afterEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@sobremesa/shared";
import { fakePb } from "./fake-pb";
import type { PasteFile, PasteValues } from "./schema";
import { pasteMemory, type ServerState } from "./submit";
import { emptyValues } from "./values";

let fake: ReturnType<typeof fakePb>;
const fakeServer = (failAt = Infinity) => {
  fake?.restore();
  fake = fakePb({ failAt });
};
const calls = () => fake.calls;

const image = (name: string): PasteFile => ({
  key: name,
  file: new File(["x"], name, { type: "image/webp" }),
  caption: `pie ${name}`,
  alt: `alt ${name}`,
});
const photos = (...names: string[]): PasteValues => ({
  ...emptyValues("photo_set"),
  title: "Escrito antes como memoria",
  images: names.map(image),
});
const ctx = { recipe: "r1", author: "u1" };
const fresh = (): ServerState => ({ media: [], uploaded: {} });

afterEach(() => fake.restore());

describe("pasteMemory", () => {
  it("creates the note as a draft, uploads its files in order and only then sends it to review", async () => {
    fakeServer();
    const progress = vi.fn();
    await pasteMemory(photos("a.webp", "b.webp"), ctx, fresh(), progress);
    expect(calls()).toEqual([
      "POST notes draft",
      "POST media a.webp sort=0 alt=alt a.webp",
      "POST media b.webp sort=1 alt=alt b.webp",
      "PATCH notes n1 in_review",
    ]);
    // Only the fields of the kind: the title written for a memory doesn't go with the photos.
    expect(fake.notes[0]).toMatchObject({
      kind: "photo_set",
      title: "",
      recipe: "r1",
      author: "u1",
      embeds: [],
    });
    expect(progress.mock.calls).toEqual([
      [0, 2],
      [1, 2],
      [2, 2],
    ]);
  });

  it("stops at a failed upload with the note still a draft, and the retry picks up where it stopped", async () => {
    fakeServer(2);
    const state = fresh();
    const values = photos("a.webp", "b.webp");
    await expect(pasteMemory(values, ctx, state)).rejects.toMatchObject({ status: 400 });
    expect(calls()).toEqual([
      "POST notes draft",
      "POST media a.webp sort=0 alt=alt a.webp",
      "POST media b.webp failed",
    ]);
    expect(state).toMatchObject({ note: "n1", uploaded: { "a.webp": { id: "m1" } } });

    fakeServer();
    await pasteMemory(values, ctx, state);
    expect(calls()).toEqual([
      "PATCH notes n1 fields",
      "POST media b.webp sort=1 alt=alt b.webp",
      "PATCH notes n1 in_review",
    ]);
  });

  it("editing a draft: removed files go before the note changes, and stored ones only change what changed", async () => {
    fakeServer();
    const stored = (id: string, sort: number) =>
      ({ id, collectionId: "cm", file: `${id}.webp`, title: `pie ${id}`, alt: `alt ${id}`, sort }) as Media;
    const state: ServerState = {
      note: "n1",
      media: [stored("m1", 0), stored("m2", 1), stored("m3", 2)],
      uploaded: {},
    };
    const keep = (m: Media): PasteFile => ({ key: m.id, stored: m, caption: m.title, alt: m.alt });
    // m3 moves first, m2 goes away and m1 keeps its place.
    await pasteMemory({ ...photos(), images: [keep(state.media[2]), keep(state.media[0])] }, ctx, state);
    expect(calls()).toEqual([
      "DELETE media m2",
      "PATCH notes n1 fields",
      'PATCH media m3 {"title":"pie m3","alt":"alt m3","sort":0}',
      'PATCH media m1 {"title":"pie m1","alt":"alt m1","sort":1}',
      "PATCH notes n1 in_review",
    ]);
  });

  it("a video link removes a stored file first and goes as the note's only embed", async () => {
    fakeServer();
    const state: ServerState = {
      note: "n1",
      media: [{ id: "m1", collectionId: "cm", file: "v.mp4", title: "", alt: "", sort: 0 } as Media],
      uploaded: {},
    };
    await pasteMemory(
      { ...emptyValues("video"), link: " https://vimeo.com/1 ", caption: "La olla" },
      ctx,
      state,
    );
    expect(calls()).toEqual(["DELETE media m1", "PATCH notes n1 fields", "PATCH notes n1 in_review"]);
    expect(fake.notes[0]).toMatchObject({ kind: "video", title: "La olla", embeds: ["https://vimeo.com/1"] });
  });
});
