"use client";

import { NUTRIENTS, type NutritionFacts } from "@sobremesa/shared";
import { ChevronDownIcon } from "lucide-react";
import { useId, useState } from "react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatNutrient } from "../format";

/** Nutrition facts as the server computed them on save (server/nutrition, ADR-0007); nothing is computed here.
 *  Lines the server could not convert are listed so readers know the estimate is partial. Below the ingredients:
 *  closed on phones (the title opens it), always open from `lg`, where the closed content is shown by CSS so the
 *  server's HTML already has it in place. */
export function NutritionTable({ facts, manual }: { facts: NutritionFacts | null; manual: boolean }) {
  const [open, setOpen] = useState(false);
  const contentId = useId();
  const hasServing = !!facts && Object.keys(facts.per_serving ?? {}).length > 0;
  const has100 = !!facts && Object.keys(facts.per_100g ?? {}).length > 0;
  if (!facts || (!hasServing && !has100)) return null;
  const missing = facts.missing ?? [];
  return (
    <section aria-labelledby="receta-nutricion" className="flex flex-col gap-4 font-receta text-cafe">
      {/* The button names itself after the title and stretches over the whole row (after:), so the title opens it. */}
      <div className="relative flex items-center justify-between gap-2 border-b border-receta-linea pb-2">
        <h2 id="receta-nutricion" className="text-3xl font-semibold text-receta-acento italic md:text-4xl">
          {t("nutrition.title")}
        </h2>
        <button
          type="button"
          aria-labelledby="receta-nutricion"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen(!open)}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-receta-acento after:absolute after:inset-0 hover:bg-muted lg:hidden"
        >
          <ChevronDownIcon aria-hidden className={cn("size-6 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      <div id={contentId} className={cn("flex flex-col gap-4", !open && "hidden lg:flex")}>
        <table className="w-full border-collapse text-base md:text-lg">
          <thead>
            <tr className="border-b-2 border-receta-linea text-left">
              <th scope="col" className="py-2 pr-3 pl-2.5 font-semibold md:pl-5">
                {t("nutrition.nutrient")}
              </th>
              {hasServing && (
                <th scope="col" className="py-2 pr-3 text-right font-semibold lg:last:pr-6">
                  {t("nutrition.perServing")}
                </th>
              )}
              {has100 && (
                <th scope="col" className="py-2 text-right font-semibold lg:pr-6">
                  {t("nutrition.per100g")}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {NUTRIENTS.map((n) => (
              <tr key={n} className="border-b border-receta-linea">
                {/* Sugars and saturated fat are part of the line above: indented, as on a label. */}
                <th
                  scope="row"
                  className={cn(
                    "py-2 pr-3 text-left font-normal",
                    n === "sugars" || n === "sat_fat" ? "pl-6 md:pl-10" : "pl-2.5 md:pl-5",
                  )}
                >
                  {t(`nutrient.${n}`)}
                </th>
                {hasServing && (
                  <td className="py-2 pr-3 text-right whitespace-nowrap lg:last:pr-6">
                    {formatNutrient(facts.per_serving[n], n)}
                  </td>
                )}
                {has100 && (
                  <td className="py-2 text-right whitespace-nowrap lg:pr-6">
                    {formatNutrient(facts.per_100g[n], n)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-col gap-1 text-base">
          <p>{t("nutrition.disclaimer")}</p>
          {manual ? (
            <p>{t("nutrition.manual")}</p>
          ) : (
            <p>
              {t("nutrition.coverage", { counted: facts.counted, total: facts.quantified })}
              {missing.length > 0 && <> {t("nutrition.missing", { lines: missing.join(" · ") })}</>}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
