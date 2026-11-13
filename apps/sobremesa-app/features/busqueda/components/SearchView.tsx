import Link from "next/link";
import { ActiveFilters, type ActiveFilter } from "@/components/ActiveFilters";
import { FilterSheet } from "@/components/FilterSheet";
import { RecipeGrid } from "@/components/RecipeGrid";
import { SectionHeading } from "@/components/SectionHeading";
import { t } from "@/lib/i18n";
import type { TaxonomyFilter } from "@/lib/taxonomy";
import { resultsSummary } from "../format";
import { searchHref, type SearchState } from "../params";
import type { IngredientOption, SearchResult } from "../queries";
import { SearchBar } from "./SearchBar";
import { SearchFilters } from "./SearchFilters";
import { SearchPagination } from "./SearchPagination";

/** /buscar, in the language of /recetas: heading, search box, filters (sidebar or sheet), chips, cards and pages.
 *  `result` is null when the search API failed. */
export function SearchView({
  state,
  result,
  filters,
  ingredients,
  chips,
}: {
  state: SearchState;
  result: SearchResult | null;
  filters: TaxonomyFilter[];
  ingredients: IngredientOption[];
  chips: ActiveFilter[];
}) {
  const form = <SearchFilters state={state} filters={filters} ingredients={ingredients} />;
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-10 px-5 pt-12 pb-20 md:px-15">
      <SectionHeading as="h1" id="buscar" title={t("search.title")} subtitle={t("search.subtitle")} />
      <SearchBar state={state} />
      <div className="grid gap-10 lg:grid-cols-[17rem_1fr]">
        <aside className="hidden lg:block">{form}</aside>
        <section aria-labelledby="buscar-resultados" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id="buscar-resultados" aria-live="polite" className="text-lg text-muted-foreground">
              {result ? resultsSummary(result) : t("search.results")}
            </h2>
            <div className="lg:hidden">
              <FilterSheet count={chips.length}>{form}</FilterSheet>
            </div>
          </div>
          <ActiveFilters active={chips} />
          {!result ? (
            <p role="alert" className="text-xl text-cafe italic">
              {t("search.error")}
            </p>
          ) : result.items.length > 0 ? (
            <RecipeGrid recipes={result.items} />
          ) : state.page > 1 ? (
            // A page past the last one (an old link, or results that changed): offer the first page.
            <p className="text-xl text-cafe italic">
              {t("search.pastEnd")}{" "}
              <Link
                href={searchHref({ ...state, page: 1 })}
                className="text-secondary not-italic underline underline-offset-4"
              >
                {t("search.firstPage")}
              </Link>
            </p>
          ) : (
            <p className="text-xl text-cafe italic">
              {chips.length > 0 ? t("search.emptyFiltered") : t("search.empty")}
            </p>
          )}
          {result && result.items.length > 0 && <SearchPagination state={state} hasMore={result.hasMore} />}
        </section>
      </div>
    </div>
  );
}
