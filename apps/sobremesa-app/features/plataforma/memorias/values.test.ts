import { describe, expect, it } from "vitest";
import type { Note, Taxonomy, Term } from "@sobremesa/shared";
import { termOptions } from "../editor/values";
import { EMPTY_VALUES, otherTerms, patchFor, storedValues, valuesFrom } from "./values";

const base = { collectionId: "c", collectionName: "x" };
const tax = (id: string, key: string) => ({ ...base, id, key, name: { es: key } }) as Taxonomy;
const term = (id: string, taxonomy: string, parent = "") =>
  ({ ...base, id, taxonomy, key: id, name: { es: id }, parent, active: true }) as Term;
const options = termOptions({
  taxonomies: [tax("tr", "region"), tax("to", "occasion"), tax("td", "dish_type")],
  terms: [term("nl", "tr"), term("mty", "tr", "nl"), term("navidad", "to"), term("postre", "td")],
});

const note = {
  ...base,
  id: "n1",
  title: "La abuela Chela",
  kind: "poem",
  recipe: "r1",
  summary: "",
  body: "Versos.",
  cover: "c.webp",
  embeds: [{ url: "https://youtu.be/dQw4w9WgXcQ", provider: "youtube", src: "x" }],
  terms: ["mty", "nl", "navidad", "postre"],
} as unknown as Note;

describe("valuesFrom", () => {
  it("fills the form from a note, links one per line and terms split by taxonomy", () => {
    expect(valuesFrom(note, options)).toEqual({
      title: "La abuela Chela",
      kind: "poem",
      recipe: "r1",
      summary: "",
      body: "Versos.",
      cover: "c.webp",
      embeds: "https://youtu.be/dQw4w9WgXcQ",
      region: "nl",
      occasions: ["navidad"],
    });
  });

  it("shows a note without kind as a memory", () => {
    expect(valuesFrom({ ...note, kind: "", embeds: null }, options)).toMatchObject({
      kind: "memory",
      embeds: "",
    });
  });
});

describe("storedValues", () => {
  it("holds no kind for a new note, so the form's default is saved with the title", () => {
    expect(storedValues(null, EMPTY_VALUES).kind).toBe("");
    expect(storedValues(note, EMPTY_VALUES).kind).toBe("poem");
  });
});

describe("otherTerms", () => {
  it("keeps the terms the form doesn't show", () => {
    expect(otherTerms(note, valuesFrom(note, options))).toEqual(["mty", "postre"]);
  });
});

describe("patchFor", () => {
  const values = { ...valuesFrom(note, options), embeds: " https://vimeo.com/1 \n\n" };

  it("joins the terms back with the ones not shown, sends links as a list and a removed cover as null", () => {
    expect(patchFor(["region", "embeds", "cover"], { ...values, cover: "" }, ["mty"])).toEqual({
      terms: ["nl", "navidad", "mty"],
      embeds: ["https://vimeo.com/1"],
      cover: null,
    });
  });

  it("sends the other fields as they are", () => {
    expect(patchFor(["title", "recipe"], { ...values, recipe: "" }, [])).toEqual({
      title: "La abuela Chela",
      recipe: "",
    });
  });
});
