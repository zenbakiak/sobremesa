import { describe, expect, it } from "vitest";
import type { Recipe, Term } from "@sobremesa/shared";
import {
  isoDuration,
  jsonLdScript,
  plainText,
  recipeDescription,
  recipeJsonLd,
  steps,
  truncate,
} from "./seo";

// Same cases as apps/web/lib/seo.test.ts.

describe("plainText", () => {
  it("turns markdown into one line of text", () => {
    expect(plainText("## La **historia**\n\n> Mi [abuela](http://x) decía…\n- uno\n1. dos")).toBe(
      "La historia Mi abuela decía… uno dos",
    );
  });
});

describe("truncate", () => {
  it("cuts at word boundaries", () => {
    expect(truncate("corto", 10)).toBe("corto");
    expect(truncate("Dulce de leche quemada de cabra con nuez", 20)).toBe("Dulce de leche…");
    expect(truncate("x".repeat(500), 160).length).toBeLessThanOrEqual(160);
  });
});

describe("recipeDescription", () => {
  it("falls back from summary to story to a generic line", () => {
    expect(recipeDescription({ title: "A", summary: "Resumen corto.", story: "Historia" })).toBe(
      "Resumen corto.",
    );
    expect(recipeDescription({ title: "A", summary: "", story: "Mi **abuela** la hacía." })).toBe(
      "Mi abuela la hacía.",
    );
    expect(recipeDescription({ title: "Glorias", summary: "", story: "" })).toMatch(
      /^Receta de Glorias en Sobremesa/,
    );
    expect(
      recipeDescription({ title: "A", summary: "palabra ".repeat(60), story: "" }).length,
    ).toBeLessThanOrEqual(160);
  });
});

describe("isoDuration", () => {
  it("writes ISO 8601 durations", () => {
    expect(isoDuration(45)).toBe("PT45M");
    expect(isoDuration(90)).toBe("PT1H30M");
    expect(isoDuration(120)).toBe("PT2H");
    expect(isoDuration(0)).toBeUndefined();
  });
});

describe("steps", () => {
  it("splits instructions into steps", () => {
    expect(steps("1. Hervir la leche.\n\n2. Agregar **nuez**.\n- Servir")).toEqual([
      "Hervir la leche.",
      "Agregar nuez.",
      "Servir",
    ]);
  });
});

const term = (taxonomy: string, es: string) => ({ id: es, taxonomy, name: { es } }) as unknown as Term;

describe("recipeJsonLd", () => {
  it("builds a schema.org Recipe", () => {
    const r = {
      title: "Pan de Muerto",
      summary: "Pan de yema con azahar.",
      story: "",
      slug: "pan-de-muerto",
      instructions: "1. Amasar.\n2. Hornear.",
      prep_minutes: 40,
      cook_minutes: 35,
      servings: 8,
      yield: "",
      tags: ["ofrenda"],
      published_at: "2026-10-02 18:00:00.000Z",
      ingredient_lines: [{ text: "500 g de harina" }, { text: "4 huevos" }],
      nutrition: { per_serving: { kcal: 637, protein: 13.9, sodium_mg: 102 } },
      expand: { author: { name: "Ana" } },
    } as unknown as Recipe;
    const ld = recipeJsonLd(r, {
      url: "https://sobremesa.mx/recetas/pan-de-muerto",
      image: "https://img/x.jpg",
      terms: [
        term("dish_type", "Pan"),
        term("cuisine", "Mexicana"),
        term("region", "Nuevo León"),
        term("season", "Día de Muertos"),
      ],
      taxonomyOf: (t) => t.taxonomy,
    });
    expect(ld["@type"]).toBe("Recipe");
    expect(ld.totalTime).toBe("PT1H15M");
    expect(ld.recipeYield).toBe("8 porciones");
    expect(ld.recipeCategory).toBe("Pan");
    expect(ld.recipeCuisine).toBe("Mexicana, Nuevo León");
    expect(ld.keywords).toBe("Pan, Mexicana, Nuevo León, Día de Muertos, ofrenda");
    expect(ld.recipeIngredient).toEqual(["500 g de harina", "4 huevos"]);
    expect(ld.recipeInstructions).toEqual([
      { "@type": "HowToStep", text: "Amasar." },
      { "@type": "HowToStep", text: "Hornear." },
    ]);
    expect(ld.nutrition).toEqual({
      "@type": "NutritionInformation",
      servingSize: "1 porción",
      calories: "637 kcal",
      proteinContent: "13.9 g",
      sodiumContent: "102 mg",
    });
    expect(ld.datePublished).toBe("2026-10-02");
    expect(ld.author).toEqual({ "@type": "Person", name: "Ana" });
    expect(ld.image).toEqual(["https://img/x.jpg"]);
  });

  it("omits what is unknown", () => {
    const ld = recipeJsonLd(
      {
        title: "X",
        summary: "",
        story: "",
        instructions: "",
        prep_minutes: 0,
        cook_minutes: 0,
        servings: 0,
        yield: "",
        tags: null,
        ingredient_lines: null,
        nutrition: null,
        published_at: "",
      } as unknown as Recipe,
      { url: "u" },
    );
    for (const k of [
      "image",
      "author",
      "totalTime",
      "recipeYield",
      "nutrition",
      "keywords",
      "datePublished",
    ]) {
      expect(ld, `${k} should be omitted`).not.toHaveProperty(k);
    }
  });
});

describe("jsonLdScript", () => {
  it("can't break out of its script tag", () => {
    const s = jsonLdScript({ name: "</script><script>alert(1)</script>" });
    expect(s).not.toContain("</script>");
    expect(JSON.parse(s).name).toBe("</script><script>alert(1)</script>");
  });
});
