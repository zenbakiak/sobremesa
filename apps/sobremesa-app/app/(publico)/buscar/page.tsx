import type { Metadata } from "next";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SearchSync } from "@/components/SearchSync";
import { SearchView } from "@/features/busqueda/components/SearchView";
import { searchMetadata } from "@/features/busqueda/meta";
import { parseSearchParams, searchChips } from "@/features/busqueda/params";
import { getIngredientOptions, searchRecipes } from "@/features/busqueda/queries";
import { getPublicTaxonomy } from "@/lib/public-taxonomy";
import { taxonomyFilters } from "@/lib/taxonomy";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return searchMetadata(parseSearchParams(await searchParams));
}

export default async function SearchPage({ searchParams }: Props) {
  const query = await searchParams;
  const state = parseSearchParams(query);
  const [taxonomy, ingredients, result] = await Promise.all([
    getPublicTaxonomy(),
    getIngredientOptions(),
    searchRecipes(state),
  ]);
  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }]} />
      <SearchSync path="/buscar" rendered={query} />
      <SearchView
        state={state}
        result={result}
        filters={taxonomyFilters(taxonomy)}
        ingredients={ingredients}
        chips={searchChips(state, taxonomy, ingredients)}
      />
    </>
  );
}
