// Pure formatting of a recipe's data for its page (tested in format.test.ts).

import type { IngredientLine, Nutrient, Recipe } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

/** Minutes as people say them: "45 min", "1 h", "1 h 30 min". Empty for 0 or less. */
export function formatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t("time.minutes", { m });
  return m ? t("time.hoursMinutes", { h, m }) : t("time.hours", { h });
}

export type RecipeFact = { label: string; value: string };

/** Times, servings/yield and difficulty that the recipe has, in reading order. */
export function recipeFacts(
  r: Pick<Recipe, "prep_minutes" | "cook_minutes" | "servings" | "yield" | "difficulty">,
): RecipeFact[] {
  const total = (r.prep_minutes || 0) + (r.cook_minutes || 0);
  const facts: [string, string][] = [
    ["recipe.prep", formatMinutes(r.prep_minutes)],
    ["recipe.cook", formatMinutes(r.cook_minutes)],
    // The total only says something new when both parts are known.
    ["recipe.total", r.prep_minutes > 0 && r.cook_minutes > 0 ? formatMinutes(total) : ""],
    ["recipe.servings", r.servings > 0 ? String(r.servings) : ""],
    ["recipe.yield", r.yield],
    ["recipe.difficulty", r.difficulty ? t(`difficulty.${r.difficulty}`) : ""],
  ];
  return facts.filter(([, value]) => value).map(([key, value]) => ({ label: t(key), value }));
}

export type IngredientGroup = { name: string; lines: IngredientLine[] };

/** Ingredient lines grouped by `group`, groups in order of first appearance; lines without a group come first. */
export function groupIngredients(lines: IngredientLine[] | null): IngredientGroup[] {
  const groups = new Map<string, IngredientLine[]>([["", []]]);
  for (const line of lines ?? []) {
    const name = line.group?.trim() ?? "";
    groups.set(name, [...(groups.get(name) ?? []), line]);
  }
  return [...groups].filter(([, l]) => l.length > 0).map(([name, l]) => ({ name, lines: l }));
}

export const nutrientUnit = (n: Nutrient) => (n === "kcal" ? "kcal" : n === "sodium_mg" ? "mg" : "g");

/** "637 kcal", "13.9 g"; "—" when the server has no value. */
export function formatNutrient(value: number | null | undefined, n: Nutrient): string {
  return value == null
    ? "—"
    : `${value.toLocaleString("es-MX", { maximumFractionDigits: 1 })} ${nutrientUnit(n)}`;
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The line's note, unless its text already says it ("Perejil al gusto" with the note "al gusto"). */
export function lineNote(line: IngredientLine): string {
  const note = line.note?.trim() ?? "";
  return note && !fold(line.text).includes(fold(note)) ? note : "";
}
