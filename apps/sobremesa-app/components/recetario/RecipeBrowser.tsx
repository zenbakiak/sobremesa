import type { ReactNode } from "react";
import Link from "next/link";
import type { RecipeCardData } from "@/components/RecipeCard";
import { t, tAround } from "@/lib/i18n";
import type { TermPillsData } from "@/lib/term-pills";
import { NoRecipesWithTerm, NoSearchResults } from "./EmptyStates";
import { RecipeRow } from "./RecipeRow";
import { RecipesHero } from "./RecipesHero";
import { TermPills } from "./TermPills";

const note = "font-serif text-xl text-recetario-texto italic";

/** /recetas and /buscar (docs/diseno/contexto/recetas-2/): the header, the term pills and the recipes as rows. With a
 *  search text (`query`) it says what it shows, and a text that found nothing shows Buscar2Vacio instead of the pills.
 *  `recipes` is null when the search API failed; `pastEnd` links to page 1 of a search past its last page. */
export function RecipeBrowser({
  query,
  pills,
  recipes,
  status,
  termHref,
  pastEnd,
  pagination,
}: {
  query?: string;
  pills: TermPillsData;
  recipes: RecipeCardData[] | null;
  /** How many recipes there are, for screen readers. */
  status: string;
  /** The page filtered by a recipe's tag. */
  termHref: (ref: string) => string;
  pastEnd?: string;
  pagination?: ReactNode;
}) {
  // "Todas" is the first pill: unmarked, the page is filtered by a term.
  const [all] = pills.row;
  const filtered = !all.current;
  // A text that found nothing, with no term or page to blame.
  const foundNothing = recipes?.length === 0 && !pastEnd && !filtered;
  let results: ReactNode;
  if (!recipes) {
    results = (
      <p role="alert" className={note}>
        {t("search.error")}
      </p>
    );
  } else if (recipes.length > 0) {
    results = (
      <>
        <ul className="flex flex-col gap-8">
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <RecipeRow recipe={recipe} termHref={termHref} />
            </li>
          ))}
        </ul>
        {pagination}
      </>
    );
  } else if (pastEnd) {
    // A page past the last one (an old link, or results that changed): offer the first page.
    results = (
      <p className={note}>
        {t("search.pastEnd")}{" "}
        <Link href={pastEnd} className="text-secondary not-italic underline underline-offset-4">
          {t("search.firstPage")}
        </Link>
      </p>
    );
  } else if (filtered) {
    results = <NoRecipesWithTerm allHref={all.href} />;
  } else {
    results = <p className={note}>{t("recipes.empty")}</p>;
  }

  const [before, after] = tAround("search.showing", "q");
  return (
    <div className="bg-recetario-fondo font-cuenta text-recetario-tinta">
      <RecipesHero />
      <div className="contenedor flex flex-col gap-12 pt-8 pb-16">
        {query && foundNothing ? (
          <NoSearchResults query={query} />
        ) : (
          <>
            <TermPills pills={pills} />
            <section aria-labelledby="recetas-resultados" className="flex flex-col gap-8">
              {query ? (
                <>
                  <h2 id="recetas-resultados" className="text-xl text-recetario-texto">
                    {before}
                    <span className="font-medium text-recetario-tinta">“{query}”</span>
                    {after}
                  </h2>
                  <p aria-live="polite" className="sr-only">
                    {status}
                  </p>
                </>
              ) : (
                <h2 id="recetas-resultados" aria-live="polite" className="sr-only">
                  {status}
                </h2>
              )}
              {results}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
