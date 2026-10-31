import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { siteOpenGraph } from "@/lib/site-meta";
import { searchMetadata } from "./meta";
import type { SearchState } from "./params";

const empty: SearchState = { q: "", refs: [], ingredients: [], difficulty: "", page: 1 };

describe("searchMetadata", () => {
  it("lets the bare page be indexed", () => {
    const meta = searchMetadata(empty);
    expect(meta.title).toBe(es["search.title"]);
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe("/buscar");
    expect(meta.openGraph).toMatchObject({
      ...siteOpenGraph,
      url: "/buscar",
      title: es["search.title"],
      description: es["search.description"],
    });
  });

  it("keeps searches out of the index, with the text in the title", () => {
    const meta = searchMetadata({ ...empty, q: "machacado" });
    expect(meta.robots).toEqual({ index: false });
    expect(meta.title).toBe("Recetas con «machacado»");
    expect(meta.alternates?.canonical).toBe("/buscar?q=machacado");
    for (const s of [
      { refs: ["a:b"] },
      { ingredients: ["huevo"] },
      { difficulty: "easy" as const },
      { page: 2 },
    ])
      expect(searchMetadata({ ...empty, ...s }).robots).toEqual({ index: false });
  });
});
