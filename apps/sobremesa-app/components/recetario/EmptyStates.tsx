import Link from "next/link";
import { t, tAround } from "@/lib/i18n";
import { pill } from "./pill";

/** A term no published recipe has (yet): the way back to every recipe. */
export function NoRecipesWithTerm({ allHref }: { allHref: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-recetario-texto px-6 py-14 text-center">
      <p className="font-serif text-tarjeta font-bold text-recetario-texto">{t("recipes.emptyTerm")}</p>
      <Link href={allHref} scroll={false} className={pill({ tone: "outline" })}>
        {t("recipes.showAll")}
      </Link>
    </div>
  );
}

/** A text that found nothing (Buscar2Vacio): it replaces the pills and the list. */
export function NoSearchResults({ query }: { query: string }) {
  const [before, after] = tAround("search.noResults", "q");
  return (
    <section
      aria-labelledby="buscar-vacio"
      className="flex flex-col items-center gap-7 pt-16 pb-14 text-center"
    >
      <h2
        id="buscar-vacio"
        className="max-w-225 font-serif text-3xl/tight font-bold wrap-anywhere text-recetario-texto"
      >
        {before}
        <span className="text-recetario-tinta">{query}</span>
        {after}
      </h2>
      <p className="max-w-160 text-xl text-recetario-texto">{t("search.tryAnother")}</p>
      <Link href="/recetas" className={pill({ tone: "outline" })}>
        {t("search.allRecipes")}
      </Link>
    </section>
  );
}
