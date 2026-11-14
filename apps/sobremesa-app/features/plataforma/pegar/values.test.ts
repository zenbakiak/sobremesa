import { ClientResponseError } from "pocketbase";
import { describe, expect, it } from "vitest";
import type { Media, Note } from "@sobremesa/shared";
import { emptyValues, mediaFields, noteFields, pasteErrors, valuesFrom } from "./values";

const note = (extra: Partial<Note> = {}) =>
  ({
    id: "n1",
    kind: "memory",
    title: "Los domingos",
    body: "Mi abuela hacía caldo.",
    attribution: "",
    signature: "Lucía",
    embeds: [],
    ...extra,
  }) as Note;
const media = (id: string, extra: Partial<Media> = {}) =>
  ({
    id,
    collectionId: "cm",
    file: `${id}.webp`,
    title: `pie ${id}`,
    alt: `alt ${id}`,
    sort: 0,
    ...extra,
  }) as Media;

/** A 400 of PocketBase with these field errors. */
const badRequest = (data: Record<string, { message: string }>) =>
  new ClientResponseError({ status: 400, response: { message: "Faltan datos.", data } });

describe("valuesFrom", () => {
  it("fills the text fields of a memory and its signature", () => {
    expect(valuesFrom(note(), [])).toEqual({
      ...emptyValues("memory"),
      title: "Los domingos",
      body: "Mi abuela hacía caldo.",
      signature: "Lucía",
    });
  });

  it("opens an older story as a memory", () => {
    expect(valuesFrom(note({ kind: "story" }), []).kind).toBe("memory");
    expect(valuesFrom(note({ kind: "" }), []).kind).toBe("memory");
  });

  it("reads a video's caption from the note's title and its link from the embeds", () => {
    const v = valuesFrom(
      note({
        kind: "video",
        title: "La olla",
        embeds: [{ url: "https://vimeo.com/1", provider: "vimeo", src: "" }],
      }),
      [],
    );
    expect(v).toMatchObject({ kind: "video", caption: "La olla", title: "", link: "https://vimeo.com/1" });
  });

  it("puts the stored media in the kind's file field, in order", () => {
    const v = valuesFrom(note({ kind: "photo_set" }), [media("m1"), media("m2")]);
    expect(v.images).toEqual([
      {
        key: "m1",
        stored: { id: "m1", collectionId: "cm", file: "m1.webp" },
        caption: "pie m1",
        alt: "alt m1",
      },
      {
        key: "m2",
        stored: { id: "m2", collectionId: "cm", file: "m2.webp" },
        caption: "pie m2",
        alt: "alt m2",
      },
    ]);
    expect(v.audio).toEqual([]);
    expect(valuesFrom(note({ kind: "audio" }), [media("a1")]).audio).toHaveLength(1);
  });
});

describe("noteFields", () => {
  const written = {
    title: " Título ",
    body: "Texto",
    attribution: " Tía Nena ",
    signature: " Lucía ",
    link: " https://youtu.be/x ",
    caption: " Pie ",
  };

  it("sends only the fields of the kind, trimmed, and empties the rest", () => {
    expect(noteFields({ ...emptyValues("quote"), ...written })).toEqual({
      kind: "quote",
      title: "",
      body: "Texto",
      attribution: "Tía Nena",
      signature: "Lucía",
      embeds: [],
    });
    expect(noteFields({ ...emptyValues("photo_set"), ...written })).toMatchObject({
      title: "",
      body: "",
      attribution: "",
    });
    expect(noteFields({ ...emptyValues("audio"), ...written })).toMatchObject({
      title: "Título",
      body: "Texto",
      attribution: "",
    });
  });

  it("a video sends its caption as the title and its link as the only embed", () => {
    expect(noteFields({ ...emptyValues("video"), ...written })).toEqual({
      kind: "video",
      title: "Pie",
      body: "",
      attribution: "",
      signature: "Lucía",
      embeds: ["https://youtu.be/x"],
    });
    expect(noteFields({ ...emptyValues("video"), link: "  " }).embeds).toEqual([]);
  });
});

describe("mediaFields", () => {
  const v = { ...emptyValues("video"), caption: " La olla ", title: " Cilantro " };
  const f = { key: "k", caption: " pie ", alt: " alt " };
  it("gives an image its own caption and alt; a video the form's caption, an audio its title", () => {
    expect(mediaFields("images", f, v)).toEqual({ title: "pie", alt: "alt" });
    expect(mediaFields("video", f, v)).toEqual({ title: "La olla", alt: "" });
    expect(mediaFields("audio", f, v)).toEqual({ title: "Cilantro", alt: "" });
  });
});

describe("pasteErrors", () => {
  it("puts each server field on the form's field for the kind", () => {
    const err = badRequest({
      title: { message: "Falta el título." },
      embeds: { message: "Solo YouTube o Vimeo." },
      body: { message: "Muy largo." },
      cover: { message: "No es del formulario." },
    });
    expect(pasteErrors(err, "video")).toEqual({
      fields: { caption: "Falta el título.", link: "Solo YouTube o Vimeo.", body: "Muy largo." },
      message: "Faltan datos.",
    });
    expect(pasteErrors(err, "memory").fields).toMatchObject({ title: "Falta el título." });
  });

  it("puts a media error on the kind's file field, and none for a kind without files", () => {
    const err = badRequest({ media: { message: "Sube de 1 a 5 imágenes." } });
    expect(pasteErrors(err, "photo_set").fields).toEqual({ images: "Sube de 1 a 5 imágenes." });
    expect(pasteErrors(badRequest({ file: { message: "Muy pesado." } }), "audio").fields).toEqual({
      audio: "Muy pesado.",
    });
    expect(pasteErrors(err, "quote").fields).toEqual({});
  });
});
