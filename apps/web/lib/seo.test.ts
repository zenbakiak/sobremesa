import { test } from "node:test";
import assert from "node:assert/strict";
import type { Recipe, Term } from "@sobremesa/shared";
import { isoDuration, jsonLdScript, plainText, recipeDescription, recipeJsonLd, steps, truncate } from "./seo.ts";

test("markdown to plain text", () => {
  assert.equal(plainText("## La **historia**\n\n> Mi [abuela](http://x) decía…\n- uno\n1. dos"), "La historia Mi abuela decía… uno dos");
});

test("truncate at word boundaries", () => {
  assert.equal(truncate("corto", 10), "corto");
  assert.equal(truncate("Dulce de leche quemada de cabra con nuez", 20), "Dulce de leche…");
  assert.ok(truncate("x".repeat(500), 160).length <= 160);
});

test("description falls back from summary to story to a generic line", () => {
  assert.equal(recipeDescription({ title: "A", summary: "Resumen corto.", story: "Historia" }), "Resumen corto.");
  assert.equal(recipeDescription({ title: "A", summary: "", story: "Mi **abuela** la hacía." }), "Mi abuela la hacía.");
  assert.match(recipeDescription({ title: "Glorias", summary: "", story: "" }), /^Receta de Glorias en Sobremesa/);
  assert.ok(recipeDescription({ title: "A", summary: "palabra ".repeat(60), story: "" }).length <= 160);
});

test("ISO 8601 durations", () => {
  assert.equal(isoDuration(45), "PT45M");
  assert.equal(isoDuration(90), "PT1H30M");
  assert.equal(isoDuration(120), "PT2H");
  assert.equal(isoDuration(0), undefined);
});

test("instructions to steps", () => {
  assert.deepEqual(steps("1. Hervir la leche.\n\n2. Agregar **nuez**.\n- Servir"), ["Hervir la leche.", "Agregar nuez.", "Servir"]);
});

const term = (taxonomy: string, es: string) => ({ id: es, taxonomy, name: { es } }) as unknown as Term;

test("schema.org Recipe", () => {
  const r = {
    title: "Pan de Muerto", summary: "Pan de yema con azahar.", story: "", slug: "pan-de-muerto",
    instructions: "1. Amasar.\n2. Hornear.", prep_minutes: 40, cook_minutes: 35, servings: 8, yield: "",
    tags: ["ofrenda"], published_at: "2026-10-02 18:00:00.000Z",
    ingredient_lines: [{ text: "500 g de harina" }, { text: "4 huevos" }],
    nutrition: { per_serving: { kcal: 637, protein: 13.9, sodium_mg: 102 } },
    expand: { author: { name: "Ana" } },
  } as unknown as Recipe;
  const ld = recipeJsonLd(r, {
    url: "https://sobremesa.mx/recetas/pan-de-muerto", image: "https://img/x.jpg",
    terms: [term("dish_type", "Pan"), term("cuisine", "Mexicana"), term("region", "Nuevo León"), term("season", "Día de Muertos")],
    taxonomyOf: (t) => t.taxonomy,
  });
  assert.equal(ld["@type"], "Recipe");
  assert.equal(ld.totalTime, "PT1H15M");
  assert.equal(ld.recipeYield, "8 porciones");
  assert.equal(ld.recipeCategory, "Pan");
  assert.equal(ld.recipeCuisine, "Mexicana, Nuevo León");
  assert.equal(ld.keywords, "Pan, Mexicana, Nuevo León, Día de Muertos, ofrenda");
  assert.deepEqual(ld.recipeIngredient, ["500 g de harina", "4 huevos"]);
  assert.deepEqual(ld.recipeInstructions, [{ "@type": "HowToStep", text: "Amasar." }, { "@type": "HowToStep", text: "Hornear." }]);
  assert.deepEqual(ld.nutrition, { "@type": "NutritionInformation", servingSize: "1 porción", calories: "637 kcal", proteinContent: "13.9 g", sodiumContent: "102 mg" });
  assert.equal(ld.datePublished, "2026-10-02");
  assert.deepEqual(ld.author, { "@type": "Person", name: "Ana" });
  assert.deepEqual(ld.image, ["https://img/x.jpg"]);
});

test("schema.org Recipe omits what is unknown", () => {
  const ld = recipeJsonLd({ title: "X", summary: "", story: "", instructions: "", prep_minutes: 0, cook_minutes: 0, servings: 0,
    yield: "", tags: null, ingredient_lines: null, nutrition: null, published_at: "" } as unknown as Recipe, { url: "u" });
  for (const k of ["image", "author", "totalTime", "recipeYield", "nutrition", "keywords", "datePublished"]) {
    assert.equal(k in ld, false, `${k} should be omitted`);
  }
});

test("JSON-LD can't break out of its script tag", () => {
  const s = jsonLdScript({ name: "</script><script>alert(1)</script>" });
  assert.ok(!s.includes("</script>"));
  assert.equal(JSON.parse(s).name, "</script><script>alert(1)</script>");
});
