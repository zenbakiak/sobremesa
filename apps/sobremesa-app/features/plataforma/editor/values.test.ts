import { describe, expect, it, vi } from "vitest";
import type { Recipe, Taxonomy, Term } from "@sobremesa/shared";
import { EMPTY_VALUES, otherTerms, patchFor, same, storedValues, termOptions, valuesFrom } from "./values";

const base = { collectionId: "c", collectionName: "x" };
const tax = (id: string, key: string) => ({ ...base, id, key, name: { es: key } }) as Taxonomy;
const term = (id: string, taxonomy: string, parent = "", active = true) =>
  ({ ...base, id, taxonomy, key: id, name: { es: id }, parent, active, sort: 0 }) as Term;

const options = termOptions({
  taxonomies: [tax("tr", "region"), tax("to", "occasion"), tax("td", "dish_type"), tax("ts", "season")],
  terms: [
    term("nl", "tr"),
    term("coah", "tr"),
    term("mty", "tr", "nl"),
    term("navidad", "to"),
    term("viejo", "to", "", false),
    term("postre", "td"),
    term("cuaresma", "ts"),
  ],
});

const recipe = {
  ...base,
  id: "r1",
  title: "Cabrito",
  servings: 0,
  terms: ["mty", "nl", "navidad", "postre", "cuaresma"],
  summary: "",
  prep_minutes: 20,
  cook_minutes: 0,
  ingredients_text: "1 cabrito",
  instructions: "Asar.",
  cover: "c.webp",
  shared_by: "",
  own_recipe: true,
  sharer_story: "",
  memory: "",
  manuscript_photo: "",
  family_photo: "",
  wizard_step: 2,
} as unknown as Recipe;

describe("termOptions", () => {
  it("offers states (regions without parent), their municipalities, and the active occasions and dish types", () => {
    expect(options.states.map((s) => s.id)).toEqual(["nl", "coah"]);
    expect(options.municipalities("nl").map((m) => m.id)).toEqual(["mty"]);
    expect(options.municipalities("coah")).toEqual([]);
    expect(options.municipalities("")).toEqual([]);
    expect(options.occasions.map((o) => o.id)).toEqual(["navidad"]);
    expect(options.dishTypes.map((o) => o.id)).toEqual(["postre"]);
  });
});

describe("valuesFrom", () => {
  it("splits the terms by taxonomy and fills the defaults the stepper needs", () => {
    const values = valuesFrom(recipe, options);
    expect(values).toMatchObject({
      region: "nl",
      municipality: "mty",
      occasions: ["navidad"],
      dish_types: ["postre"],
      servings: 1,
      prep_minutes: "20",
      cook_minutes: "",
      wizard_step: 2,
    });
    expect(otherTerms(recipe, values)).toEqual(["cuaresma"]);
  });

  it("opens a recipe never saved from the stepper on step 1", () => {
    expect(valuesFrom({ ...recipe, wizard_step: 0 }, options).wizard_step).toBe(1);
  });

  it("knows what the server really holds where the form shows a default", () => {
    const values = valuesFrom(recipe, options);
    expect(storedValues(recipe, values)).toEqual({ ...values, servings: 0, wizard_step: 2 });
    expect(storedValues(null, EMPTY_VALUES)).toEqual({ ...EMPTY_VALUES, servings: 0, wizard_step: 0 });
  });

  // A recipe imported (or created) before ingredients_text existed: its ingredients are only lines.
  const imported = {
    ...recipe,
    status: "draft",
    ingredients_text: "",
    ingredient_lines: [
      { text: "1 cabrito", quantity: 1 },
      { text: "2 chiles", group: "Salsa" },
    ],
    instructions: "Asar.\r\nServir.\rComer.",
  } as Recipe;

  it("writes the ingredients from their lines when there is no ingredients_text", () => {
    expect(valuesFrom(imported, options).ingredients_text).toBe("1 cabrito\n#### Salsa\n2 chiles");
  });

  it("keeps ingredients_text when it has something, whatever the lines", () => {
    const values = valuesFrom({ ...imported, ingredients_text: "1 cabrito entero" }, options);
    expect(values.ingredients_text).toBe("1 cabrito entero");
  });

  it("ends every line with \\n", () => {
    const values = valuesFrom({ ...imported, ingredients_text: "1 cabrito\r\n2 chiles\r3 ajos" }, options);
    expect(values.ingredients_text).toBe("1 cabrito\n2 chiles\n3 ajos");
    expect(values.instructions).toBe("Asar.\nServir.\nComer.");
  });

  it("saves the derived ingredients and the normalized instructions of a draft, nothing of another status", () => {
    const values = valuesFrom(imported, options);
    const stored = storedValues(imported, values);
    expect(stored.ingredients_text).toBe("");
    expect(stored.instructions).toBe(imported.instructions);
    expect(same(stored.ingredients_text, values.ingredients_text)).toBe(false);
    const inReview = { ...imported, status: "in_review" } as Recipe;
    expect(storedValues(inReview, values)).toMatchObject({
      ingredients_text: values.ingredients_text,
      instructions: values.instructions,
    });
  });
});

describe("patchFor", () => {
  const values = { ...EMPTY_VALUES, region: "nl", municipality: "mty", occasions: ["navidad"] };
  const catalog = vi.fn(async () => [{ id: "cab", key: "cabrito", name: { es: "Cabrito" }, aliases: null }]);

  it("joins the terms back, keeping the ones the stepper doesn't show", async () => {
    expect(await patchFor(["municipality"], values, { catalog, otherTerms: ["cuaresma"] })).toEqual({
      terms: ["nl", "mty", "navidad", "cuaresma"],
    });
    expect(catalog).not.toHaveBeenCalled();
  });

  it("sends the parsed ingredient lines with the text, minutes as numbers and a removed photo as null", async () => {
    const body = await patchFor(
      ["ingredients_text", "prep_minutes", "cover", "title"],
      { ...values, ingredients_text: "#### Carne\n1 cabrito", prep_minutes: "", cover: "", title: "Cabrito" },
      { catalog, otherTerms: [] },
    );
    expect(body).toEqual({
      ingredients_text: "#### Carne\n1 cabrito",
      ingredient_lines: [{ text: "1 cabrito", quantity: 1, group: "Carne", ingredient: "cab" }],
      prep_minutes: 0,
      cover: null,
      title: "Cabrito",
    });
  });
});

describe("same", () => {
  it("compares lists by their items and anything else by identity", () => {
    expect(same(["a"], ["a"])).toBe(true);
    expect(same(["a"], ["a", "b"])).toBe(false);
    expect(same(new File([], "a"), new File([], "a"))).toBe(false);
    expect(same("x", "x")).toBe(true);
  });
});
