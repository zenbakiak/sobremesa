import { NUTRIENTS, type NutritionFacts } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatNutrient } from "../format";

/** Nutrition facts as the server computed them on save (server/nutrition, ADR-0007); nothing is computed here.
 *  Lines the server could not convert are listed so readers know the estimate is partial. */
export function NutritionTable({ facts, manual }: { facts: NutritionFacts | null; manual: boolean }) {
  const hasServing = !!facts && Object.keys(facts.per_serving ?? {}).length > 0;
  const has100 = !!facts && Object.keys(facts.per_100g ?? {}).length > 0;
  if (!facts || (!hasServing && !has100)) return null;
  const missing = facts.missing ?? [];
  return (
    <section aria-labelledby="receta-nutricion" className="flex flex-col gap-4">
      <h2 id="receta-nutricion" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("nutrition.title")}
      </h2>
      <table className="w-full max-w-xl border-collapse text-lg">
        <thead>
          <tr className="border-b-2 border-cafe text-left">
            <th scope="col" className="py-2 pr-4 font-semibold">
              {t("nutrition.nutrient")}
            </th>
            {hasServing && (
              <th scope="col" className="py-2 pr-4 text-right font-semibold">
                {t("nutrition.perServing")}
              </th>
            )}
            {has100 && (
              <th scope="col" className="py-2 text-right font-semibold">
                {t("nutrition.per100g")}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {NUTRIENTS.map((n) => (
            <tr key={n} className="border-b border-border">
              {/* Sugars and saturated fat are part of the line above: indented, as on a label. */}
              <th
                scope="row"
                className={cn(
                  "py-2 pr-4 text-left font-normal",
                  (n === "sugars" || n === "sat_fat") && "pl-6",
                )}
              >
                {t(`nutrient.${n}`)}
              </th>
              {hasServing && (
                <td className="py-2 pr-4 text-right">{formatNutrient(facts.per_serving[n], n)}</td>
              )}
              {has100 && <td className="py-2 text-right">{formatNutrient(facts.per_100g[n], n)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-col gap-1 text-base text-muted-foreground">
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
    </section>
  );
}
