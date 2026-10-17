// Pure form <-> record conversions used by the editor and the ingredient catalog (tested in forms.test.ts).

import {
  fold, matchIngredient, NUTRIENTS, parseIngredientLine,
  type Ingredient, type IngredientLine, type NutrientValues,
} from "@sobremesa/shared";

type CatalogItem = Pick<Ingredient, "id" | "key" | "name" | "aliases">;

/** Textarea lines -> ingredient_lines. A line ending in ":" starts a group ("Para la salsa:"). */
export function toLines(text: string, catalog: CatalogItem[]): IngredientLine[] {
  let group = "";
  const out: IngredientLine[] = [];
  for (const raw of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (raw.endsWith(":")) { group = raw.slice(0, -1); continue; }
    const { name, ...line } = parseIngredientLine(raw);
    const match = matchIngredient(name, catalog);
    out.push({ ...line, ...(group && { group }), ...(match && { ingredient: match.id }) });
  }
  return out;
}

/** ingredient_lines -> textarea text (inverse of toLines). */
export function fromLines(lines: IngredientLine[] | null): string {
  let group = "";
  return (lines ?? []).map((l) => {
    const head = (l.group ?? "") !== group ? `${(group = l.group ?? "") && `${group}:\n`}` : "";
    return head + l.text;
  }).join("\n");
}

/** Per-serving values typed in the nutrition table (fields n_kcal…), or null when they match `current`. */
export function editedNutrition(form: FormData, current: NutrientValues | undefined): NutrientValues | null {
  const typed = Object.fromEntries(NUTRIENTS.map((n) => {
    const raw = String(form.get(`n_${n}`) ?? "").trim().replace(",", ".");
    return [n, raw === "" ? null : Number(raw)];
  }));
  const same = NUTRIENTS.every((n) => (typed[n] ?? null) === (current?.[n] ?? null));
  return same ? null : Object.fromEntries(Object.entries(typed).filter(([, v]) => v !== null && !Number.isNaN(v)));
}

/** { taza: 125, cda: 8 } -> "taza=125, cda=8" */
export const unitsToText = (u: Record<string, number> | null) => Object.entries(u ?? {}).map(([k, v]) => `${k}=${v}`).join(", ");

/** "Taza = 125, cda=8, mal" -> { taza: 125, cda: 8 } (accents and case folded, invalid parts dropped). */
export function textToUnits(s: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of s.split(",")) {
    const [k, v] = part.split("=").map((x) => x.trim());
    if (k && v && !Number.isNaN(Number(v)) && Number(v) > 0) out[fold(k)] = Number(v);
  }
  return out;
}

/** "a, b ,, c" -> ["a", "b", "c"]; split on `sep` (comma for tags, newline for embed links). */
export const splitList = (s: unknown, sep: string | RegExp = ",") =>
  String(s ?? "").split(sep).map((x) => x.trim()).filter(Boolean);

/** Note editor form -> notes record fields (cover and status are handled by the page). */
export function noteFromForm(form: FormData) {
  return {
    title: String(form.get("title") ?? ""),
    kind: String(form.get("kind") ?? ""),
    summary: String(form.get("summary") ?? ""),
    body: String(form.get("body") ?? ""),
    recipe: String(form.get("recipe") ?? ""),
    embeds: splitList(form.get("embeds"), /\r?\n/),
    terms: form.getAll("terms").map(String),
    tags: splitList(form.get("tags")),
  };
}
