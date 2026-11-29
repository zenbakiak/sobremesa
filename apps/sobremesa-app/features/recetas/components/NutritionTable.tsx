import { NUTRIENTS, type NutritionFacts } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatNutrient } from "../format";

/** Whether the server left any value to show. */
export function hasNutrition(facts: NutritionFacts | null): facts is NutritionFacts {
  return (
    !!facts &&
    (Object.keys(facts.per_serving ?? {}).length > 0 || Object.keys(facts.per_100g ?? {}).length > 0)
  );
}

/** Nutrition facts as the server computed them on save (server/nutrition, ADR-0007); nothing is computed here.
 *  Lines the server could not convert are listed so readers know the estimate is partial. Shown in NutritionDialog. */
export function NutritionTable({ facts, manual }: { facts: NutritionFacts; manual: boolean }) {
  const hasServing = Object.keys(facts.per_serving ?? {}).length > 0;
  const has100 = Object.keys(facts.per_100g ?? {}).length > 0;
  const missing = facts.missing ?? [];
  return (
    <div className="flex flex-col gap-4">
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
  );
}
