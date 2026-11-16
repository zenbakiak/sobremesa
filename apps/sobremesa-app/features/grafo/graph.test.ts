import { describe, expect, it } from "vitest";
import {
  ALBUMS,
  albumId,
  albumSize,
  buildGraph,
  graphSummary,
  initialFilters,
  legend,
  recipeIndex,
  SIMILAR,
  type GraphData,
} from "./graph";

// Two recipes with memories (one of them without the field, as an older server answers) and one with none.
const data: GraphData = {
  taxonomies: [
    { key: "region", name: { es: "Región" } },
    { key: "season", name: { es: "Temporada" } },
    { key: "ingredient", name: { es: "Ingredientes" } },
  ],
  terms: [
    { id: "nl", key: "nuevo_leon", name: { es: "Nuevo León" }, taxonomy: "region" },
    { id: "mty", key: "monterrey", name: { es: "Monterrey" }, taxonomy: "region", parent: "nl" },
    { id: "cua", key: "cuaresma_mx", name: { es: "Cuaresma" }, taxonomy: "season" },
    { id: "ing:h", key: "huevo", name: { es: "Huevo" }, taxonomy: "ingredient" },
  ],
  recipes: [
    { id: "r1", title: "Machacado", slug: "machacado", terms: ["mty", "cua", "ing:h"], memories: 3 },
    { id: "r2", title: "Cabrito", slug: "cabrito", terms: ["nl"], memories: 0 },
    { id: "r3", title: "Atole", slug: "atole", terms: null },
    { id: "r4", title: "Capirotada", slug: "capirotada", terms: ["cua"], memories: 40 },
  ],
  links: [{ source: "r1", target: "r2", s: 0.8 }],
};

const ids = (xs: { id: string }[]) => xs.map((x) => x.id).sort();
const edges = (links: { source: string; target: string; kind: string }[]) =>
  links.map((l) => `${l.kind}:${l.source}-${l.target}`).sort();

describe("buildGraph", () => {
  it("starts with every filter on but ingredients", () => {
    const on = initialFilters(data);
    expect([...on].sort()).toEqual([ALBUMS, SIMILAR, "region", "season"].sort());
    const { nodes } = buildGraph(data, on);
    expect(nodes.find((n) => n.id === "ing:h")).toBeUndefined();
  });

  it("adds one album per recipe with memories, tied to its recipe", () => {
    const { nodes, links } = buildGraph(data, initialFilters(data));
    const albums = nodes.filter((n) => n.kind === "album");
    expect(ids(albums)).toEqual([albumId("r1"), albumId("r4")]);
    expect(albums.find((n) => n.id === albumId("r1"))).toMatchObject({
      count: 3,
      label: "Álbum de Machacado",
      type: "Álbum · 3 memorias",
    });
    expect(links.filter((l) => l.kind === "album")).toEqual([
      { source: "r1", target: albumId("r1"), kind: "album" },
      { source: "r4", target: albumId("r4"), kind: "album" },
    ]);
  });

  it("draws recipe–term, parent–child and likeness edges", () => {
    const { links } = buildGraph(data, initialFilters(data));
    expect(edges(links)).toEqual(
      [
        "tree:mty-r1",
        "tree:cua-r1",
        "tree:nl-r2",
        "tree:cua-r4",
        "tree:nl-mty",
        "sim:r1-r2",
        `album:r1-${albumId("r1")}`,
        `album:r4-${albumId("r4")}`,
      ].sort(),
    );
  });

  it("turning a taxonomy off takes its terms and their edges", () => {
    const on = initialFilters(data);
    on.delete("region");
    const { nodes, links } = buildGraph(data, on);
    expect(nodes.some((n) => n.id === "nl" || n.id === "mty")).toBe(false);
    expect(links.some((l) => ["nl", "mty"].includes(l.source))).toBe(false);
    expect(nodes.some((n) => n.id === "cua")).toBe(true);
  });

  it("turning ingredients on adds them with their edges", () => {
    const { nodes, links } = buildGraph(data, new Set(["ingredient"]));
    expect(ids(nodes.filter((n) => n.kind === "term"))).toEqual(["ing:h"]);
    expect(edges(links)).toEqual(["tree:ing:h-r1"]);
  });

  it("turning Parecidas off takes the likeness edges, and Álbumes the albums and their edges", () => {
    const on = initialFilters(data);
    on.delete(SIMILAR);
    expect(buildGraph(data, on).links.some((l) => l.kind === "sim")).toBe(false);
    on.delete(ALBUMS);
    const { nodes, links } = buildGraph(data, on);
    expect(nodes.some((n) => n.kind === "album")).toBe(false);
    expect(links.some((l) => l.kind === "album")).toBe(false);
    expect(nodes.filter((n) => n.kind === "recipe")).toHaveLength(4);
  });

  it("skips likeness edges to recipes it doesn't have", () => {
    const stray = { ...data, links: [{ source: "r1", target: "gone", s: 0.9 }] };
    expect(buildGraph(stray, initialFilters(stray)).links.some((l) => l.kind === "sim")).toBe(false);
  });

  it("links each kind of node to its page", () => {
    const { nodes } = buildGraph(data, new Set([...initialFilters(data), "ingredient"]));
    const href = (id: string) => nodes.find((n) => n.id === id)?.href;
    expect(href("r1")).toBe("/recetas/machacado");
    expect(href(albumId("r1"))).toBe("/recetas/machacado/memorias");
    expect(href("mty")).toBe("/buscar?terms=region:monterrey");
    expect(href("ing:h")).toBe("/buscar?ingredients=huevo");
  });

  it("makes child terms smaller and labels recipes only while they fit", () => {
    const { nodes } = buildGraph(data, initialFilters(data));
    const size = (id: string) => nodes.find((n) => n.id === id)?.size ?? 0;
    expect(size("mty")).toBeLessThan(size("nl"));
    expect(nodes.find((n) => n.id === "r1")?.labelled).toBe(true);
    const many = {
      ...data,
      recipes: Array.from({ length: 16 }, (_, i) => ({
        id: `r${i}`,
        title: `R${i}`,
        slug: `r${i}`,
        terms: [],
      })),
    };
    expect(buildGraph(many, initialFilters(many)).nodes.some((n) => n.labelled && n.kind === "recipe")).toBe(
      false,
    );
  });
});

describe("albumSize", () => {
  it("grows with the memories up to a cap", () => {
    expect(albumSize(2)).toBeGreaterThan(albumSize(1));
    expect(albumSize(40)).toBe(albumSize(1000));
    expect(albumSize(40)).toBeGreaterThan(albumSize(2));
  });
});

describe("legend, summary and list", () => {
  it("has one toggle per taxonomy, Parecidas and Álbumes", () => {
    expect(legend(data).map((x) => x.label)).toEqual([
      "Región",
      "Temporada",
      "Ingredientes",
      "Parecidas",
      "Álbumes",
    ]);
  });

  it("counts recipes, classifications (no ingredients) and albums", () => {
    expect(graphSummary(data)).toBe("4 recetas · 3 clasificaciones · 2 álbumes");
  });

  it("lists every recipe by title with its album when it has one", () => {
    expect(recipeIndex(data).map((r) => [r.title, r.href, r.album?.href ?? null])).toEqual([
      ["Atole", "/recetas/atole", null],
      ["Cabrito", "/recetas/cabrito", null],
      ["Capirotada", "/recetas/capirotada", "/recetas/capirotada/memorias"],
      ["Machacado", "/recetas/machacado", "/recetas/machacado/memorias"],
    ]);
  });
});
