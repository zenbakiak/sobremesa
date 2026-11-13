import { describe, expect, it } from "vitest";
import { fromIngredientLines, ingredientsMarkdown, toIngredientLines } from "./ingredients";

const catalog = [
  { id: "azucar", key: "azucar", name: { es: "Azúcar" }, aliases: null },
  { id: "chile", key: "chile_ancho", name: { es: "Chile ancho" }, aliases: ["chile ancho seco"] },
];

describe("toIngredientLines", () => {
  it("turns #### titles into groups and parses quantity, unit and the catalog ingredient", () => {
    const text =
      "1 kg de carne de res\n\n#### Salsa\n2 cucharadas de azúcar\n- 3 chiles anchos, sin semillas";
    expect(toIngredientLines(text, catalog)).toEqual([
      { text: "1 kg de carne de res", quantity: 1, unit: "kg" },
      { text: "2 cucharadas de azúcar", quantity: 2, unit: "cda", group: "Salsa", ingredient: "azucar" },
      {
        text: "3 chiles anchos, sin semillas",
        quantity: 3,
        note: "sin semillas",
        group: "Salsa",
        ingredient: "chile",
      },
    ]);
  });

  it("gives no lines for empty text", () => {
    expect(toIngredientLines(" \n\n", catalog)).toEqual([]);
  });
});

describe("fromIngredientLines", () => {
  const lines = [
    { text: "1 kg de carne de res", quantity: 1, unit: "kg" },
    { text: "2 cucharadas de azúcar", group: "Salsa", ingredient: "azucar" },
    { text: "3 chiles anchos", group: "Salsa" },
    { text: "1 bolillo", group: "Para servir" },
  ];

  it("writes one line per ingredient and a #### title where the group changes", () => {
    expect(fromIngredientLines(lines)).toBe(
      "1 kg de carne de res\n#### Salsa\n2 cucharadas de azúcar\n3 chiles anchos\n#### Para servir\n1 bolillo",
    );
  });

  it("is read back by toIngredientLines with the same texts and groups", () => {
    const back = toIngredientLines(fromIngredientLines(lines), catalog);
    expect(back.map(({ text, group }) => ({ text, group }))).toEqual(
      lines.map(({ text, group }) => ({ text, group })),
    );
  });

  it("gives empty text for no lines", () => {
    expect(fromIngredientLines(null)).toBe("");
    expect(fromIngredientLines([])).toBe("");
  });
});

describe("ingredientsMarkdown", () => {
  it("keeps titles and lists every other line", () => {
    expect(ingredientsMarkdown("1 kg de carne\n#### Salsa\n- 2 chiles\n")).toBe(
      "- 1 kg de carne\n\n#### Salsa\n\n- 2 chiles",
    );
  });
});
