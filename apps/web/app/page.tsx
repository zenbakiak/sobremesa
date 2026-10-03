import Link from "next/link";
import { serverPb } from "@/lib/pb";
import { search, taxonomies } from "@/lib/catalog";
import { label, t } from "@/lib/i18n";
import RecipeCard from "@/components/RecipeCard";
import LiveRefresh from "@/components/LiveRefresh";

export const dynamic = "force-dynamic";

export default async function Home() {
  const pb = serverPb();
  const [latest, taxs] = await Promise.all([search(pb, {}), taxonomies(pb)]);
  const seasons = taxs.find((tx) => tx.key === "season")?.terms ?? [];

  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }, { collection: "terms" }]} />
      <section className="hero">
        <h1>{t("site.name")}</h1>
        <p>{t("site.tagline")}</p>
        <form action="/buscar" className="searchbar">
          <input type="search" name="q" placeholder={t("home.searchPlaceholder")} aria-label={t("nav.search")} />
          <button>{t("search.submit")}</button>
        </form>
      </section>

      <h2>{t("home.bySeason")}</h2>
      <div className="chips">
        {seasons.map((s) => (
          <Link key={s.id} className="chip" href={`/buscar?terms=season:${s.key}`}>{label(s.name)}</Link>
        ))}
      </div>

      <h2>{t("home.latest")}</h2>
      <div className="grid">
        {latest.items.map((r) => <RecipeCard key={r.id} recipe={r} />)}
      </div>
    </>
  );
}
