import { describe, expect, it } from "vitest";
import type { Term } from "@sobremesa/shared";
import { siteOpenGraph } from "@/lib/site-meta";
import type { RecipeDetail } from "./queries";
import { recipeLd, recipeMetadata, recipesMetadata } from "./meta";

const term = (taxonomy: string, es: string, active = true, hidden = false) =>
  ({ id: es, name: { es }, active, expand: { taxonomy: { key: taxonomy, hidden } } }) as unknown as Term;

const recipe = (over: Partial<RecipeDetail> = {}) =>
  ({
    id: "r1",
    collectionId: "sm_recipes",
    slug: "glorias",
    title: "Glorias",
    summary: "Dulce de leche quemada con nuez.",
    story: "",
    instructions: "1. Cocer.",
    cover: "glorias.jpg",
    tags: ["dulce"],
    published_at: "2026-10-02 18:00:00.000Z",
    updated: "2026-10-03 10:00:00.000Z",
    expand: { author: { name: "Ana" }, terms: [term("dish_type", "Postre"), term("region", "Linares")] },
    ...over,
  }) as RecipeDetail;

describe("recipeMetadata", () => {
  it("shares the cover and keeps the site's Open Graph fields", () => {
    const meta = recipeMetadata(recipe());
    expect(meta.alternates?.canonical).toBe("/recetas/glorias");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      locale: siteOpenGraph.locale,
      type: "article",
      url: "/recetas/glorias",
      title: "Glorias",
      description: "Dulce de leche quemada con nuez.",
      authors: ["Ana"],
      tags: ["Postre", "Linares", "dulce"],
    });
    const [image] = (meta.openGraph?.images ?? []) as { url: string; width: number }[];
    expect(image.url).toContain("/api/files/sm_recipes/r1/glorias.jpg?thumb=1200x800");
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("leaves inactive terms and those of hidden taxonomies out of the tags", () => {
    const terms = [
      term("dish_type", "Postre"),
      term("region", "Linares", false),
      term("season", "Cuaresma", true, true),
    ];
    const meta = recipeMetadata(
      recipe({ expand: { author: { name: "Ana" }, terms } } as Partial<RecipeDetail>),
    );
    expect(meta.openGraph).toMatchObject({ tags: ["Postre", "dulce"] });
  });

  it("shares no image without a cover", () => {
    const meta = recipeMetadata(recipe({ cover: "" }));
    expect(meta.openGraph?.images).toBeUndefined();
    expect(meta.twitter).toMatchObject({ card: "summary" });
  });
});

describe("recipeLd", () => {
  it("uses absolute URLs and each term's taxonomy", () => {
    const ld = recipeLd(recipe());
    expect(ld.url).toMatch(/^https?:\/\/.+\/recetas\/glorias$/);
    expect(ld.recipeCategory).toBe("Postre");
    expect(ld.recipeCuisine).toBe("Linares");
    expect(ld.image[0]).toContain("thumb=1200x800");
  });
});

describe("recipesMetadata", () => {
  it("has one canonical URL per filter and page", () => {
    const meta = recipesMetadata({ page: 2, refs: ["region:linares"] });
    expect(meta.title).toBe("Recetas · página 2");
    expect(meta.alternates?.canonical).toBe("/recetas?terms=region:linares&page=2");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      url: meta.alternates?.canonical,
    });
    expect(recipesMetadata({ page: 1, refs: [] }).title).toBe("Recetas");
  });
});
