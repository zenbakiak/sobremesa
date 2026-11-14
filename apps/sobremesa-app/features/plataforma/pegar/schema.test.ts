import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { isVideoLink, type PasteFile, pasteSchema, type PasteValues } from "./schema";
import { emptyValues } from "./values";

const MB = 1024 * 1024;
const file = (type: string, size = 1000, name = "f") => new File([new Uint8Array(size)], name, { type });
const item = (f: File, extra: Partial<PasteFile> = {}): PasteFile => ({
  key: f.name + Math.random(),
  file: f,
  caption: "",
  alt: "Una olla verde",
  ...extra,
});
const image = (extra: Partial<PasteFile> = {}) => item(file("image/webp"), extra);

/** The problems of `values` by path ("images.0.alt"), or {} when they pass. */
function problems(values: Partial<PasteValues>) {
  const res = pasteSchema.safeParse({ ...emptyValues(), ...values });
  return Object.fromEntries((res.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
}

describe("pasteSchema", () => {
  it("asks a memory and a poem for title and body, a quote for its body only", () => {
    expect(problems({ kind: "memory" })).toEqual({ title: es["form.required"], body: es["form.required"] });
    expect(problems({ kind: "poem", title: "La tarde", body: "Hierve despacio" })).toEqual({});
    expect(problems({ kind: "quote" })).toEqual({ body: es["form.required"] });
    expect(problems({ kind: "quote", body: "El caldo no se apura." })).toEqual({});
  });

  it("allows 10 000 characters in the body, counted as the server does (not UTF-16 units)", () => {
    expect(problems({ kind: "quote", body: "a".repeat(10000) })).toEqual({});
    expect(problems({ kind: "quote", body: "a".repeat(10001) })).toEqual({
      body: es["form.tooLong"].replace("{n}", "10000"),
    });
    expect(problems({ kind: "quote", body: "🌶".repeat(10000) })).toEqual({});
  });

  it("checks the limits of attribution (200) and signature (120)", () => {
    expect(
      problems({ kind: "quote", body: "x", attribution: "a".repeat(201), signature: "s".repeat(121) }),
    ).toEqual({
      attribution: es["form.tooLong"].replace("{n}", "200"),
      signature: es["form.tooLong"].replace("{n}", "120"),
    });
  });

  it("ignores what was written for another kind", () => {
    expect(
      problems({ kind: "photo_set", images: [image()], title: "t".repeat(500), body: "b".repeat(20000) }),
    ).toEqual({});
  });

  it("asks a photo or illustration set for 1 to 5 images, each with its description", () => {
    expect(problems({ kind: "photo_set" })).toEqual({ images: es["pegarRecuerdo.imagesRequired"] });
    expect(problems({ kind: "illustration_set", images: [image(), image({ alt: " " })] })).toEqual({
      "images.1.alt": es["pegarRecuerdo.altRequired"],
    });
    expect(problems({ kind: "photo_set", images: Array.from({ length: 5 }, () => image()) })).toEqual({});
    expect(problems({ kind: "photo_set", images: Array.from({ length: 6 }, () => image()) })).toEqual({
      images: es["pegarRecuerdo.tooMany"].replace("{n}", "5"),
    });
  });

  it("refuses an image over 3 MB or that isn't JPG, PNG or WebP", () => {
    const big = item(file("image/jpeg", 3 * MB + 1));
    const fits = item(file("image/jpeg", 3 * MB));
    const svg = item(file("image/svg+xml"));
    expect(problems({ kind: "photo_set", images: [fits] })).toEqual({});
    expect(problems({ kind: "photo_set", images: [big, svg] })).toEqual({
      "images.0.file": es["pegarRecuerdo.fileSize"].replace("{n}", "3"),
      "images.1.file": es["pegarRecuerdo.imageType"],
    });
  });

  it("asks a video for an MP4 up to 30 MB or a YouTube or Vimeo link, not both", () => {
    const mp4 = item(file("video/mp4", 30 * MB));
    expect(problems({ kind: "video" })).toEqual({ video: es["pegarRecuerdo.videoRequired"] });
    expect(problems({ kind: "video", video: [mp4] })).toEqual({});
    expect(problems({ kind: "video", link: "https://vimeo.com/76979871" })).toEqual({});
    expect(problems({ kind: "video", video: [mp4], link: "https://youtu.be/dQw4w9WgXcQ" })).toEqual({
      link: es["pegarRecuerdo.fileOrLink"],
    });
    expect(problems({ kind: "video", link: "https://www.instagram.com/p/abc/" })).toEqual({
      link: es["pegarRecuerdo.linkInvalid"],
    });
    expect(problems({ kind: "video", video: [item(file("video/mp4", 30 * MB + 1))] })).toEqual({
      "video.0.file": es["pegarRecuerdo.fileSize"].replace("{n}", "30"),
    });
    expect(problems({ kind: "video", video: [item(file("video/quicktime"))] })).toEqual({
      "video.0.file": es["pegarRecuerdo.videoType"],
    });
  });

  it("asks an audio for one file up to 10 MB; title and transcription are optional", () => {
    expect(problems({ kind: "audio" })).toEqual({ audio: es["pegarRecuerdo.audioRequired"] });
    expect(problems({ kind: "audio", audio: [item(file("audio/mpeg", 10 * MB))] })).toEqual({});
    expect(problems({ kind: "audio", audio: [item(file("audio/wav", 10 * MB + 1))] })).toEqual({
      "audio.0.file": es["pegarRecuerdo.fileSize"].replace("{n}", "10"),
    });
    expect(problems({ kind: "audio", audio: [item(file("audio/mpeg")), item(file("audio/mpeg"))] })).toEqual({
      audio: es["pegarRecuerdo.tooMany"].replace("{n}", "1"),
    });
  });

  it("accepts a stored file without checking it again", () => {
    const stored: PasteFile = {
      key: "m1",
      stored: { id: "m1", collectionId: "c", file: "a.mp3" },
      caption: "",
      alt: "",
    };
    expect(problems({ kind: "audio", audio: [stored] })).toEqual({});
  });
});

describe("isVideoLink", () => {
  it("takes YouTube and Vimeo links only", () => {
    expect(isVideoLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(true);
    expect(isVideoLink("https://youtu.be/dQw4w9WgXcQ")).toBe(true);
    expect(isVideoLink("https://player.vimeo.com/video/1")).toBe(true);
    expect(isVideoLink("https://notyoutube.com/watch")).toBe(false);
    expect(isVideoLink("javascript:alert(1)//youtube.com")).toBe(false);
    expect(isVideoLink("youtube")).toBe(false);
  });
});
