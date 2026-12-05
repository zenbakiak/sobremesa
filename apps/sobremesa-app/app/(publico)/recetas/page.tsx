import type { Metadata } from "next";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SearchSync } from "@/components/SearchSync";
import { RecipeList } from "@/features/recetas/components/RecipeList";
import { parseListParams, resolveFilters } from "@/features/recetas/filters";
import { recipesMetadata } from "@/features/recetas/meta";
import { getRecipeList } from "@/features/recetas/queries";
import { getPublicTaxonomy } from "@/lib/public-taxonomy";
import { taxonomyFilters } from "@/lib/taxonomy";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return recipesMetadata(parseListParams(await searchParams));
}

export default async function RecipesPage({ searchParams }: Props) {
  const query = await searchParams;
  const params = parseListParams(query);
  const taxonomy = await getPublicTaxonomy();
  const { active, termIds } = resolveFilters(params.refs, taxonomy);
  const list = await getRecipeList({ page: params.page, termIds });
  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }]} />
      <SearchSync path="/recetas" rendered={query} />
      <RecipeList list={list} filters={taxonomyFilters(taxonomy)} active={active} />
    </>
  );
}
