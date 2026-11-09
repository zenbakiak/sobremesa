// The ingredients as typed in the stepper -> recipes.ingredient_lines, with the deterministic parser of
// @sobremesa/shared (no LLM, ADR-0013). Tested in ingredients.test.ts.

import {
  type Ingredient,
  type IngredientLine,
  matchIngredient,
  parseIngredientLine,
} from "@sobremesa/shared";

export type CatalogItem = Pick<Ingredient, "id" | "key" | "name" | "aliases">;

/** A Markdown title ("#### Salsa") starts a group of ingredients. */
const HEADING = /^#{1,6}\s+(.*)$/;

/** One line per ingredient; `#### Título` names the group of the lines below it. A line that names an ingredient of
 *  the catalog links to it (the server links only those and computes the nutrition from them). */
export function toIngredientLines(text: string, catalog: CatalogItem[]): IngredientLine[] {
  let group = "";
  const out: IngredientLine[] = [];
  for (const raw of text.split("\n").map((l) => l.trim())) {
    if (!raw) continue;
    const heading = HEADING.exec(raw);
    if (heading) {
      group = heading[1].trim();
      continue;
    }
    const { name, ...line } = parseIngredientLine(raw);
    const match = matchIngredient(name, catalog);
    out.push({ ...line, ...(group && { group }), ...(match && { ingredient: match.id }) });
  }
  return out;
}

/** The inverse of toIngredientLines, for recipes stored before `ingredients_text` existed (imported ones): one line
 *  per ingredient, and a `#### Título` wherever the group changes to a named one. */
export function fromIngredientLines(lines: IngredientLine[] | null) {
  let group = "";
  const out: string[] = [];
  for (const line of lines ?? []) {
    if (line.group && line.group !== group) out.push(`#### ${line.group}`);
    group = line.group ?? "";
    out.push(line.text);
  }
  return out.join("\n");
}

/** The preview of the ingredients: titles stay titles, every other line becomes an item of a list. */
export function ingredientsMarkdown(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (HEADING.test(l) ? `\n${l}\n` : `- ${l.replace(/^[-*•·]\s*/, "")}`))
    .join("\n")
    .trim();
}
