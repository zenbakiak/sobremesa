import { test } from "node:test";
import assert from "node:assert/strict";
import { editedNutrition, fromLines, noteFromForm, splitList, textToUnits, toLines, unitsToText } from "./forms.ts";

const catalog = [
  { id: "ing_harina", key: "harina_de_trigo", name: { es: "Harina de trigo" }, aliases: ["harina"] },
  { id: "ing_mant", key: "mantequilla", name: { es: "Mantequilla" }, aliases: [] },
  { id: "ing_nuez", key: "nuez", name: { es: "Nuez" }, aliases: [] },
  { id: "ing_castilla", key: "nuez_de_castilla", name: { es: "Nuez de Castilla" }, aliases: [] },
];

test("ingredient textarea -> structured lines, with groups and catalog links", () => {
  const lines = toLines(`
    2 tazas de harina, cernida
    3/4 de taza de mantequilla derretida

    Para decorar:
    1 taza de nuez de Castilla pelada
    Sal al gusto
  `, catalog);
  assert.deepEqual(lines, [
    { text: "2 tazas de harina, cernida", quantity: 2, unit: "taza", note: "cernida", ingredient: "ing_harina" },
    { text: "3/4 de taza de mantequilla derretida", quantity: 0.75, unit: "taza", ingredient: "ing_mant" },
    { text: "1 taza de nuez de Castilla pelada", quantity: 1, unit: "taza", group: "Para decorar", ingredient: "ing_castilla" },
    { text: "Sal al gusto", note: "al gusto", group: "Para decorar" },
  ]);
});

test("lines -> textarea round-trips", () => {
  const text = "1 kg de cerdo\n2 dientes de ajo\nPara servir:\nLechuga\nRábano\nPara la salsa:\n4 chiles guajillo";
  assert.equal(fromLines(toLines(text, catalog)), text);
  assert.equal(fromLines(null), "");
});

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

test("nutrition table: untouched fields mean no manual override", () => {
  const current = { kcal: 220, protein: 28.1, fat: 10.5 };
  assert.equal(editedNutrition(form({ n_kcal: "220", n_protein: "28.1", n_fat: "10.5" }), current), null);
  assert.equal(editedNutrition(form({}), undefined), null);
});

test("nutrition table: a changed value returns the typed values", () => {
  const out = editedNutrition(form({ n_kcal: "150", n_protein: "28,1", n_fat: "", n_fiber: "abc" }), { kcal: 220, protein: 28.1 });
  assert.deepEqual(out, { kcal: 150, protein: 28.1 }, "comma decimals accepted; blank and invalid dropped");
});

test("unit equivalences text <-> object", () => {
  assert.deepEqual(textToUnits("Taza = 125, cda=8, pieza=110, malo, x=abc, cero=0"), { taza: 125, cda: 8, pieza: 110 });
  assert.deepEqual(textToUnits("Cucharadita=4.2"), { cucharadita: 4.2 });
  assert.equal(unitsToText({ taza: 125, ml: 1.03 }), "taza=125, ml=1.03");
  assert.deepEqual(textToUnits(unitsToText({ taza: 125, ml: 1.03 })), { taza: 125, ml: 1.03 });
  assert.equal(unitsToText(null), "");
});

test("splitList trims and drops empties", () => {
  assert.deepEqual(splitList(" cabrito, , Navidad ,"), ["cabrito", "Navidad"]);
  assert.deepEqual(splitList(null), []);
});

test("noteFromForm: one embed link per line, tags by comma", () => {
  const f = new FormData();
  f.set("title", "La abuela");
  f.set("embeds", "https://youtu.be/dQw4w9WgXcQ\r\n\n https://vimeo.com/1 ");
  f.set("tags", "familia, linares");
  f.append("terms", "t1");
  f.append("terms", "t2");
  const n = noteFromForm(f);
  assert.deepEqual(n.embeds, ["https://youtu.be/dQw4w9WgXcQ", "https://vimeo.com/1"]);
  assert.deepEqual(n.tags, ["familia", "linares"]);
  assert.deepEqual(n.terms, ["t1", "t2"]);
  assert.equal(n.recipe, "");
});
