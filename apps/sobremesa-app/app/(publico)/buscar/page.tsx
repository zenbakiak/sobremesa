import type { Metadata } from "next";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SearchSync } from "@/components/SearchSync";
import { SearchView } from "@/features/busqueda/components/SearchView";
import { searchMetadata } from "@/features/busqueda/meta";
import { parseSearchParams } from "@/features/busqueda/params";
import { searchRecipes } from "@/features/busqueda/queries";
import { getPopularTerms } from "@/lib/popular-terms";
import { getPublicTaxonomy } from "@/lib/public-taxonomy";
import { selectedTerm } from "@/lib/term-pills";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return searchMetadata(parseSearchParams(await searchParams));
}

export default async function SearchPage({ searchParams }: Props) {
  const query = await searchParams;
  const taxonomy = await getPublicTaxonomy();
  const parsed = parseSearchParams(query);
  // A ref no term has is dropped, as /recetas does: the page shows every recipe instead of none.
  const selected = selectedTerm(parsed.term, taxonomy);
  const state = { ...parsed, term: selected?.ref ?? "" };
  const [popular, result] = await Promise.all([getPopularTerms(taxonomy), searchRecipes(state)]);
  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }]} />
      <SearchSync path="/buscar" rendered={query} />
      <SearchView state={state} result={result} taxonomy={taxonomy} popular={popular} selected={selected} />
    </>
  );
}
