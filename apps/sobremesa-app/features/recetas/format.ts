// Pure formatting of a recipe's data for its page (tested in format.test.ts).

import type { Nutrient, Recipe } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

/** Minutes as people say them: "45 min", "1 h", "1 h y 30 min". Empty for 0 or less. */
export function formatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t("time.minutes", { m });
  return m ? t("time.hoursMinutes", { h, m }) : t("time.hours", { h });
}

export type RecipeTime = { key: "prep" | "cook" | "total"; label: string; value: string };

/** Preparation, cooking and their sum, only those the recipe has; no total when neither time is known. */
export function recipeTimes(r: Pick<Recipe, "prep_minutes" | "cook_minutes">): RecipeTime[] {
  const prep = Math.max(r.prep_minutes || 0, 0);
  const cook = Math.max(r.cook_minutes || 0, 0);
  const times: [RecipeTime["key"], string][] = [
    ["prep", formatMinutes(prep)],
    ["cook", formatMinutes(cook)],
    ["total", formatMinutes(prep + cook)],
  ];
  return times
    .filter(([, value]) => value)
    .map(([key, value]) => ({ key, label: t(`recipe.${key}`), value }));
}

export const nutrientUnit = (n: Nutrient) => (n === "kcal" ? "kcal" : n === "sodium_mg" ? "mg" : "g");

/** "637 kcal", "13.9 g"; "—" when the server has no value. */
export function formatNutrient(value: number | null | undefined, n: Nutrient): string {
  return value == null
    ? "—"
    : `${value.toLocaleString("es-MX", { maximumFractionDigits: 1 })} ${nutrientUnit(n)}`;
}
