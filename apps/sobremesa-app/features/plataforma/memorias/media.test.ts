import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { MEDIA_MAX_BYTES, mediaKind, mediaProblem, nextSort, reorder } from "./media";

const items = (...sorts: number[]) => sorts.map((sort, i) => ({ id: `m${i}`, sort }));

describe("reorder", () => {
  it("moves an item and renumbers only what changes", () => {
    expect(reorder(items(0, 1, 2), 0, 1)).toEqual([
      { id: "m1", sort: 0 },
      { id: "m0", sort: 1 },
    ]);
    expect(reorder(items(0, 1, 2), 2, 0)).toEqual([
      { id: "m2", sort: 0 },
      { id: "m0", sort: 1 },
      { id: "m1", sort: 2 },
    ]);
  });

  it("numbers items that shared a sort (uploaded elsewhere)", () => {
    expect(reorder(items(0, 0, 0), 1, 2)).toEqual([
      { id: "m2", sort: 1 },
      { id: "m1", sort: 2 },
    ]);
  });

  it("does nothing out of the list or in place", () => {
    expect(reorder(items(0, 1), 0, -1)).toEqual([]);
    expect(reorder(items(0, 1), 1, 2)).toEqual([]);
    expect(reorder(items(0, 1), 1, 1)).toEqual([]);
  });
});

describe("nextSort", () => {
  it("goes after the last one", () => {
    expect(nextSort([])).toBe(0);
    expect(nextSort(items(0, 4, 2))).toBe(5);
  });
});

describe("mediaKind", () => {
  it("tells photos, audios, PDFs and videos apart by their name", () => {
    expect(["a.JPG", "b.webp", "c.m4a", "d.mp3", "e.pdf", "f.mov", "g.mp4"].map(mediaKind)).toEqual([
      "image",
      "image",
      "audio",
      "audio",
      "pdf",
      "video",
      "video",
    ]);
  });
});

describe("mediaProblem", () => {
  const file = (type: string, size = 10) => {
    const f = new File(["x"], "f", { type });
    Object.defineProperty(f, "size", { value: size });
    return f;
  };

  it("takes the server's types up to 200 MB", () => {
    expect(mediaProblem(file("audio/mpeg"))).toBeUndefined();
    expect(mediaProblem(file("video/mp4", MEDIA_MAX_BYTES))).toBeUndefined();
    expect(mediaProblem(file("video/mp4", MEDIA_MAX_BYTES + 1))).toBe(
      es["memoryForm.mediaSize"].replace("{n}", "200"),
    );
    expect(mediaProblem(file("application/zip"))).toBe(es["memoryForm.mediaType"]);
  });
});
