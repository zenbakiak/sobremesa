import { test } from "node:test";
import assert from "node:assert/strict";
import { matchIngredient, parseIngredientLine, parseMinutes, parseQuantity, parseRecipeText } from "./parse.ts";

test("quantities", () => {
  assert.equal(parseQuantity("1 1/2 tazas")?.value, 1.5);
  assert.equal(parseQuantity("½ kg")?.value, 0.5);
  assert.equal(parseQuantity("1½ kg")?.value, 1.5);
  assert.equal(parseQuantity("2,5 l")?.value, 2.5);
  assert.equal(parseQuantity("2-3 dientes")?.value, 2);
  assert.equal(parseQuantity("una cebolla")?.value, 1);
  assert.equal(parseQuantity("1/2 taza")?.value, 0.5);
  assert.equal(parseQuantity("sal"), undefined);
});

test("ingredient lines", () => {
  assert.deepEqual(parseIngredientLine("- 2 tazas de harina de trigo, cernida"), {
    text: "2 tazas de harina de trigo, cernida", quantity: 2, unit: "taza", name: "harina de trigo", note: "cernida",
  });
  assert.deepEqual(parseIngredientLine("Sal al gusto"), { text: "Sal al gusto", name: "Sal", note: "al gusto" });
  const l = parseIngredientLine("3 dientes de ajo (picados)");
  assert.equal(l.unit, "diente");
  assert.equal(l.name, "ajo");
  assert.equal(l.note, "picados");
  assert.equal(parseIngredientLine("1 cebolla").unit, undefined);
  const m = parseIngredientLine("3/4 de taza de mantequilla derretida");
  assert.equal(m.quantity, 0.75);
  assert.equal(m.unit, "taza");
  assert.equal(m.name, "mantequilla derretida");
});

test("minutes", () => {
  assert.equal(parseMinutes("1 hora 30 minutos"), 90);
  assert.equal(parseMinutes("45 min"), 45);
  assert.equal(parseMinutes("1½ horas"), 90);
  assert.equal(parseMinutes("media hora"), 30);
  assert.equal(parseMinutes("un rato"), undefined);
  // "y media" / "y cuarto" after hours add half / a quarter of an hour.
  assert.equal(parseMinutes("Hornea 1 hora y media."), 90);
  assert.equal(parseMinutes("una hora y media"), 90);
  assert.equal(parseMinutes("2 horas y cuarto"), 135);
  assert.equal(parseMinutes("5 minutos y media hora"), 35);
});

test("match ingredient", () => {
  const catalog = [
    { id: "1", key: "papa", name: { es: "Papa" }, aliases: ["patata"] },
    { id: "2", key: "carne_seca", name: { es: "Carne seca / Machacado" }, aliases: ["machacado"] },
    { id: "3", key: "camaron", name: { es: "Camarón" }, aliases: [] },
  ];
  assert.equal(matchIngredient("papas", catalog)?.id, "1");
  assert.equal(matchIngredient("Machacado", catalog)?.id, "2");
  assert.equal(matchIngredient("camarones", catalog)?.id, "3");
  assert.equal(matchIngredient("ajo", catalog), undefined);
  const more = [...catalog,
    { id: "4", key: "nuez", name: { es: "Nuez" }, aliases: [] },
    { id: "5", key: "nuez_de_castilla", name: { es: "Nuez de Castilla" }, aliases: [] },
    { id: "6", key: "chile_poblano", name: { es: "Chile poblano" }, aliases: [] },
    { id: "7", key: "mantequilla", name: { es: "Mantequilla" }, aliases: [] }];
  assert.equal(matchIngredient("nuez de Castilla pelada", more)?.id, "5");
  assert.equal(matchIngredient("nueces", more)?.id, "4");
  assert.equal(matchIngredient("chiles poblanos", more)?.id, "6");
  assert.equal(matchIngredient("mantequilla derretida", more)?.id, "7");
  assert.equal(matchIngredient("papalo", more), undefined);
});

test("recipe text", () => {
  const r = parseRecipeText(`# Machacado con huevo
Desayuno norteño de todos los domingos.

Porciones: 4
Tiempo de preparación: 10 min
Tiempo de cocción: 1/2 hora

## Ingredientes
- 100 g de machacado
- 4 huevos
- 1 jitomate picado
- Sal al gusto

## Preparación
1. Sofríe el jitomate.
2. Agrega el machacado y los huevos.`);
  assert.equal(r.title, "Machacado con huevo");
  assert.equal(r.summary, "Desayuno norteño de todos los domingos.");
  assert.equal(r.servings, 4);
  assert.equal(r.prep_minutes, 10);
  assert.equal(r.cook_minutes, 30);
  assert.equal(r.ingredient_lines.length, 4);
  assert.equal(r.instructions, "1. Sofríe el jitomate.\n2. Agrega el machacado y los huevos.");
  assert.ok(r.confident);
  assert.equal(parseRecipeText("una receta sin estructura").confident, false);
});

test("two-column PDF: headings together, ingredients among the steps, wrapped step", () => {
  const r = parseRecipeText(`La tradicional machaca norteña se prepara así
Ingredientes
Preparación
Si no has tenido la oportunidad de desayunar unos huevos con machaca,
¡nosotros tenemos la receta! En 1928 se construía la carretera a Laredo.
½ cebolla picada
3 jitomates picados
1 taza de machaca
- 1.5 kg de frijoles
4 cdas. de aceite
1. Sofríe la cebolla con el aceite, integra la machaca. Unos minutos después añade
los huevos y cuece; luego salpimenta.
2. Acompaña con tortillas.`);
  assert.equal(r.title, "La tradicional machaca norteña se prepara así");
  assert.match(r.summary, /^Si no has tenido .* carretera a Laredo\.$/);
  assert.deepEqual(r.ingredient_lines.map((l) => l.name), ["cebolla picada", "jitomates picados", "machaca", "frijoles", "aceite"]);
  assert.equal(r.instructions,
    "1. Sofríe la cebolla con el aceite, integra la machaca. Unos minutos después añade los huevos y cuece; luego salpimenta.\n2. Acompaña con tortillas.");
  assert.ok(r.confident);
});

test("unnumbered wrapped steps join until . ! ? : or a blank line", () => {
  const r = parseRecipeText(`Rajas con queso
Ingredientes
6 chiles poblanos
1 taza de elote
Preparación
Tatema los chiles hasta que se puedan
pelar. Córtalos en rajas
y resérvalos.
Necesitas:
¿Ya están suaves?
Retíralos del fuego.
¡Cuidado!
No te quemes
Acitrona la cebolla, agrega el elote

Al final agrega el queso
¡Eso es todo!`);
  assert.equal(r.instructions, [
    "1. Tatema los chiles hasta que se puedan pelar. Córtalos en rajas y resérvalos.",
    "2. Necesitas:",
    "3. ¿Ya están suaves?",
    "4. Retíralos del fuego.",
    "5. ¡Cuidado!",
    "6. No te quemes Acitrona la cebolla, agrega el elote",
    "7. Al final agrega el queso ¡Eso es todo!",
  ].join("\n"));
  // Numbered steps keep their rule: an unmarked line continues the step, even after a period.
  assert.equal(parseRecipeText("Caldo\nIngredientes\n1 l de agua\nPreparación\n1. Hierve el agua.\nAgrega sal.\n2. Sirve.").instructions,
    "1. Hierve el agua. Agrega sal.\n2. Sirve.");
});

test("page footer (title + page number) is removed when glued or alone on its line; CRLF and CR are newlines", () => {
  const r = parseRecipeText("Pan de Plátano\r\nIngredientes\r\n2 tazas de harina\r1 cdita de bicarbonatoPan de Plátano2\r\n"
    + "Pan de Plátano 3\r\nPreparación\r\nMezcla la harina, el bicarbonato, laPan de Plátano1 mantequilla\r\n"
    + "Pan de Plátano 4\r\ny el plátano.\r\nSirve 2 Pan de Plátano 3 rebanadas.\r\nAcomoda Pan de Plátano 4\r\n\r\n"
    + "Receta de:Pan de Plátano1950\r\n\r\n¡Listo!Pan de Plátano5");
  assert.equal(r.title, "Pan de Plátano");
  assert.deepEqual(r.ingredient_lines.map((l) => l.text), ["2 tazas de harina", "1 cdita de bicarbonato"]);
  assert.equal(r.instructions, [
    "1. Mezcla la harina, el bicarbonato, la mantequilla y el plátano.",
    "2. Sirve 2 Pan de Plátano 3 rebanadas.",
    "3. Acomoda Pan de Plátano 4", // after a space at the end of a line it may be real text: kept
    "4. Receta de:Pan de Plátano1950", // a year, not a page number
    "5. ¡Listo!",
  ].join("\n"));
});
