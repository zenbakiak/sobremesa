import Link from "next/link";
import type { Metadata } from "next";
import { serverPb } from "@/lib/pb";
import { search, taxonomies, withOptions } from "@/lib/catalog";
import { label, t } from "@/lib/i18n";
import RecipeCard from "@/components/RecipeCard";
import LiveRefresh from "@/components/LiveRefresh";
import { StatsScope } from "@/components/Stats";
import { recipeTarget } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t("search.title") };

// Facets shown in the sidebar; the rest are still searchable through the API.
const FACETS = ["dish_type", "meal", "region", "season", "diet", "cooking_method", "occasion"];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const params = {
    q: String(sp.q ?? ""),
    terms: list(sp.terms),
    ingredients: String(sp.ingredients ?? ""),
    difficulty: String(sp.difficulty ?? ""),
    page: Number(sp.page ?? 1),
  };
  const pb = serverPb();
  const [results, taxs] = await Promise.all([search(pb, params), taxonomies(pb)]);

  const next = new URLSearchParams();
  if (params.q) next.set("q", params.q);
  params.terms.forEach((x) => next.append("terms", x));
  if (params.ingredients) next.set("ingredients", params.ingredients);
  if (params.difficulty) next.set("difficulty", params.difficulty);
  next.set("page", String(params.page + 1));

  return (
    <form className="layout-search">
      <LiveRefresh subs={[{ collection: "recipes" }, { collection: "terms" }]} />
      <aside>
        <label>{t("search.ingredients")}<input type="text" name="ingredients" defaultValue={params.ingredients} placeholder="pollo,papa" /></label>
        {withOptions(taxs).filter((tx) => FACETS.includes(tx.key)).map((tx) => (
          <fieldset key={tx.id}>
            <legend>{label(tx.name)}</legend>
            {tx.terms.map((term) => {
              const v = `${tx.key}:${term.key}`;
              return (
                <label key={term.id} className="check">
                  <input type="checkbox" name="terms" value={v} defaultChecked={params.terms.includes(v)} /> {label(term.name)}
                </label>
              );
            })}
          </fieldset>
        ))}
      </aside>
      <section>
        <div className="searchbar">
          <input type="search" name="q" defaultValue={params.q} placeholder={t("home.searchPlaceholder")} />
          <button>{t("search.submit")}</button>
        </div>
        {results.items.length === 0 && <p className="muted">{t("search.empty")}</p>}
        <StatsScope targets={results.items.map((r) => recipeTarget(r))} impression>
          <div className="grid">{results.items.map((r) => <RecipeCard key={r.id} recipe={r} />)}</div>
        </StatsScope>
        {results.hasMore && <p><Link href={`/buscar?${next}`}>{t("search.more")} →</Link></p>}
      </section>
    </form>
  );
}
