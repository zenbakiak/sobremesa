import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRecipeText, type Ingredient } from "@sobremesa/shared";
import { fromLlm, toRecipePayload } from "./importer.ts";

const catalog = [
  { id: "ing_huevo", key: "huevo", name: { es: "Huevo" }, aliases: ["huevos"] },
  { id: "ing_carne", key: "carne_seca", name: { es: "Carne seca / Machacado" }, aliases: ["machacado"] },
] as Ingredient[];

test("deterministic import links catalog ingredients", () => {
  const parsed = parseRecipeText("Machacado con huevo\n\nIngredientes\n- 100 g de machacado\n- 4 huevos\n- sal al gusto\n\nPreparación\n1. Mezclar y freír.");
  const p = toRecipePayload(parsed, catalog, "user1", [], "Importado de receta.txt");
  assert.equal(p.status, "draft");
  assert.equal(p.author, "user1");
  assert.deepEqual(p.ingredient_lines.map((l) => l.ingredient), ["ing_carne", "ing_huevo", undefined]);
  assert.equal(p.ingredient_lines[0].unit, "g");
});

test("LLM output is normalized like parsed text", () => {
  const p = fromLlm({
    title: "Glorias", summary: "", servings: 20, prep_minutes: null, cook_minutes: 40,
    ingredients: [{ group: null, quantity: 0.5, unit: "litros", name: "leche de cabra", note: null }],
    steps: ["Hervir la leche.", "Agregar la nuez."], terms: [],
  });
  assert.equal(p.ingredient_lines[0].unit, "l");
  assert.equal(p.ingredient_lines[0].text, "0.5 litros de leche de cabra");
  assert.equal(p.instructions, "1. Hervir la leche.\n2. Agregar la nuez.");
  assert.equal(p.prep_minutes, undefined);
});
