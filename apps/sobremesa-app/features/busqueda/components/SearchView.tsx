import { RecipeBrowser } from "@/components/recetario/RecipeBrowser";
import type { FilterTerm, TaxonomyData } from "@/lib/taxonomy";
import { termPills } from "@/lib/term-pills";
import { resultsSummary } from "../format";
import { searchHref, type SearchState } from "../params";
import type { SearchResult } from "../queries";
import { SearchPagination } from "./SearchPagination";

/** /buscar: the page of /recetas for a text, filtered by one term (`selected`, null for all); the pills and the
 *  recipes' tags keep the text. `result` is null when the search API failed. */
export function SearchView({
  state,
  result,
  taxonomy,
  popular,
  selected,
}: {
  state: SearchState;
  result: SearchResult | null;
  taxonomy: TaxonomyData;
  popular: FilterTerm[];
  selected: FilterTerm | null;
}) {
  const hrefFor = (ref: string) => searchHref({ q: state.q, term: ref });
  const pastEnd =
    result?.items.length === 0 && state.page > 1 ? searchHref({ ...state, page: 1 }) : undefined;
  return (
    <RecipeBrowser
      query={state.q || undefined}
      pills={termPills({ popular, taxonomy, selected, hrefFor })}
      recipes={result?.items ?? null}
      status={result ? resultsSummary(result) : ""}
      termHref={hrefFor}
      pastEnd={pastEnd}
      pagination={result && <SearchPagination state={state} hasMore={result.hasMore} />}
    />
  );
}
