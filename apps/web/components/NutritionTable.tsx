import { NUTRIENTS, type Nutrient, type NutritionFacts } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

export const nutrientUnit = (n: Nutrient) => (n === "kcal" ? "kcal" : n === "sodium_mg" ? "mg" : "g");

const fmt = (v: number | null | undefined, n: Nutrient) =>
  v == null ? "—" : `${v.toLocaleString("es-MX", { maximumFractionDigits: 1 })} ${nutrientUnit(n)}`;

/** Coverage line: "Estimación con 9 de 10 ingredientes" / "Ajustada manualmente". */
export function NutritionStatus({ facts, manual }: { facts: NutritionFacts; manual: boolean }) {
  if (manual) return <p className="muted">{t("nutrition.manual")}</p>;
  return (
    <p className="muted">
      {t("nutrition.coverage", { counted: facts.counted, total: facts.quantified })}
      {facts.missing.length > 0 && <> {t("nutrition.missing", { lines: facts.missing.join(" · ") })}</>}
    </p>
  );
}

export default function NutritionTable({ facts, manual }: { facts: NutritionFacts | null; manual: boolean }) {
  const hasServing = !!facts && Object.keys(facts.per_serving ?? {}).length > 0;
  const has100 = !!facts && Object.keys(facts.per_100g ?? {}).length > 0;
  if (!facts || (!hasServing && !has100)) return null;
  return (
    <section className="nutrition">
      <h2>{t("nutrition.title")}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">{t("nutrition.nutrient")}</th>
            {hasServing && <th scope="col">{t("nutrition.perServing")}</th>}
            {has100 && <th scope="col">{t("nutrition.per100g")}</th>}
          </tr>
        </thead>
        <tbody>
          {NUTRIENTS.map((n) => (
            <tr key={n} className={n === "sugars" || n === "sat_fat" ? "sub" : undefined}>
              <th scope="row">{t(`nutrient.${n}`)}</th>
              {hasServing && <td>{fmt(facts.per_serving[n], n)}</td>}
              {has100 && <td>{fmt(facts.per_100g[n], n)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="disclaimer">{t("nutrition.disclaimer")}</p>
      <NutritionStatus facts={facts} manual={manual} />
    </section>
  );
}
