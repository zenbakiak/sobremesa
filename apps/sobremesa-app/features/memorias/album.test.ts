import { describe, expect, it } from "vitest";
import {
  albumHref,
  dealColumns,
  filterHref,
  filterKind,
  KIND_FILTERS,
  memoriesPath,
  memoryDescription,
  memoryPath,
  memoryTitle,
  parseKindFilter,
  pasteHref,
  summaryText,
} from "./album";
import { memoryItem } from "@/components/memory/test-items";

describe("kind filters", () => {
  it("map each Spanish name of the address to a kind, in the design's order", () => {
    expect(KIND_FILTERS.map(([name, kind]) => `${name}:${kind}`)).toEqual([
      "todo:null",
      "memorias:memory",
      "poemas:poem",
      "frases:quote",
      "fotos:photo_set",
      "ilustraciones:illustration_set",
      "videos:video",
      "audios:audio",
    ]);
    expect(filterKind(parseKindFilter("frases"))).toBe("quote");
    expect(filterKind(parseKindFilter("todo"))).toBeUndefined();
  });

  it("read anything else as Todo", () => {
    for (const tipo of [undefined, "", "Frases", "quote", "historias", ["frases", "poemas"]])
      expect(parseKindFilter(tipo)).toBe("todo");
  });

  it("put the filter in the address, Todo being the bare page", () => {
    expect(filterHref("/memorias", "todo")).toBe("/memorias");
    expect(filterHref("/recetas/caldo/memorias", "fotos")).toBe("/recetas/caldo/memorias?tipo=fotos");
  });
});

describe("links", () => {
  it("go to the album, the form and a memory's page", () => {
    expect(albumHref("caldo de res")).toBe("/recetas/caldo%20de%20res/memorias");
    expect(pasteHref("caldo")).toBe("/plataforma/recetas/caldo/memorias/new");
    expect(memoryPath("la-olla")).toBe("/memorias/la-olla");
  });
});

describe("dealColumns", () => {
  it("deals the cards in order, one per column, so the newest stay on top", () => {
    expect(dealColumns([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([
      [1, 4, 7],
      [2, 5],
      [3, 6],
    ]);
    expect(dealColumns([1, 2, 3], 2)).toEqual([[1, 3], [2]]);
    expect(dealColumns([1, 2], 1)).toEqual([[1, 2]]);
  });

  it("keeps empty columns and at least one", () => {
    expect(dealColumns([1], 3)).toEqual([[1], [], []]);
    expect(dealColumns([1, 2], 0)).toEqual([[1, 2]]);
  });
});

describe("summaryText", () => {
  it("agrees in number", () => {
    expect(summaryText({ memories: 7, people: 5 })).toBe("7 recuerdos de 5 personas");
    expect(summaryText({ memories: 1, people: 1 })).toBe("1 recuerdo de 1 persona");
    expect(summaryText({ memories: 2, people: 1 })).toBe("2 recuerdos de 1 persona");
    expect(summaryText({ memories: 0, people: 0 })).toBe("0 recuerdos de 0 personas");
  });
});

describe("memoriesPath", () => {
  it("leaves out what is empty", () => {
    expect(memoriesPath({})).toBe("/api/sobremesa/memories");
    expect(memoriesPath({ recipe: "caldo", kind: undefined, before: "" })).toBe(
      "/api/sobremesa/memories?recipe=caldo",
    );
  });

  it("encodes every parameter", () => {
    expect(memoriesPath({ recipe: "caldo", kind: "quote", before: "MjAy+/=", limit: 20 })).toBe(
      "/api/sobremesa/memories?recipe=caldo&kind=quote&before=MjAy%2B%2F%3D&limit=20",
    );
    expect(memoriesPath({ slug: "la olla" })).toBe("/api/sobremesa/memories?slug=la+olla");
  });
});

describe("memoryTitle", () => {
  it("is the title, or the kind and signature when there is none", () => {
    expect(memoryTitle(memoryItem())).toBe("Los domingos de caldo");
    expect(memoryTitle(memoryItem({ kind: "quote", title: "" }))).toBe("Frase de Maru Treviño");
    expect(memoryTitle(memoryItem({ kind: "", title: "", signature: "" }))).toBe("Memoria");
  });
});

describe("memoryDescription", () => {
  it("is the text without Markdown marks", () => {
    expect(memoryDescription(memoryItem({ body: "## Mi **abuela**\n\n_hacía_ caldo" }))).toBe(
      "Mi abuela hacía caldo",
    );
  });

  it("cuts a long text at a word", () => {
    const text = memoryDescription(memoryItem({ body: "palabra ".repeat(40) }));
    expect(text.length).toBeLessThanOrEqual(161);
    expect(text).toMatch(/palabra…$/);
  });

  it("names the album when there is no text", () => {
    expect(memoryDescription(memoryItem({ body: "" }))).toBe("Del álbum de Caldo de verduras");
  });
});
