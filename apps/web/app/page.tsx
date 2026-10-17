import Link from "next/link";
import { serverPb } from "@/lib/pb";
import { search, taxonomies } from "@/lib/catalog";
import { label, t } from "@/lib/i18n";
import RecipeCard from "@/components/RecipeCard";
import LiveRefresh from "@/components/LiveRefresh";
import { StatsScope } from "@/components/Stats";
import { recipeTarget } from "@/lib/stats";
import type { Metadata } from "next";
import { jsonLdScript, SITE_URL } from "@/lib/seo";
import { siteOpenGraph } from "@/lib/site-meta";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: { ...siteOpenGraph, url: "/" } };

// schema.org WebSite with a search action: lets search engines show a search box for the site.
const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: t("site.name"),
  url: SITE_URL,
  inLanguage: "es-MX",
  publisher: { "@type": "Organization", name: "Laboratorio Social LabNL" },
  potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/buscar?q={q}`, "query-input": "required name=q" },
};

export default async function Home() {
  const pb = serverPb();
  const [latest, taxs] = await Promise.all([search(pb, {}), taxonomies(pb)]);
  const seasons = taxs.find((tx) => tx.key === "season")?.terms ?? [];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(websiteLd) }} />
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
      <StatsScope targets={latest.items.map((r) => recipeTarget(r))} impression>
        <div className="grid">
          {latest.items.map((r) => <RecipeCard key={r.id} recipe={r} />)}
        </div>
      </StatsScope>
    </>
  );
}
