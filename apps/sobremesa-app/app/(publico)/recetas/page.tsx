import type { Metadata } from "next";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SearchSync } from "@/components/SearchSync";
import { RecipeList } from "@/features/recetas/components/RecipeList";
import { parseListParams } from "@/features/recetas/filters";
import { recipesMetadata } from "@/features/recetas/meta";
import { getRecipeList } from "@/features/recetas/queries";
import { getPopularTerms } from "@/lib/popular-terms";
import { getPublicTaxonomy } from "@/lib/public-taxonomy";
import { selectedTerm } from "@/lib/term-pills";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return recipesMetadata(parseListParams(await searchParams));
}

export default async function RecipesPage({ searchParams }: Props) {
  const query = await searchParams;
  const params = parseListParams(query);
  const taxonomy = await getPublicTaxonomy();
  const selected = selectedTerm(params.term, taxonomy);
  const [popular, list] = await Promise.all([
    getPopularTerms(taxonomy),
    getRecipeList({ page: params.page, termIds: selected ? [selected.id] : [] }),
  ]);
  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }]} />
      <SearchSync path="/recetas" rendered={query} />
      <RecipeList list={list} taxonomy={taxonomy} popular={popular} selected={selected} />
    </>
  );
}
