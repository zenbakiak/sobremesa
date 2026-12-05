import { RecipeBrowser } from "@/components/recetario/RecipeBrowser";
import { tn } from "@/lib/i18n";
import type { FilterTerm, TaxonomyData } from "@/lib/taxonomy";
import { termPills } from "@/lib/term-pills";
import { recipesHref } from "../filters";
import type { RecipePage } from "../queries";
import { RecipePagination } from "./RecipePagination";

/** /recetas: the recipe rows filtered by one term (`selected`, null for all), with their pages. */
export function RecipeList({
  list,
  taxonomy,
  popular,
  selected,
}: {
  list: RecipePage;
  taxonomy: TaxonomyData;
  popular: FilterTerm[];
  selected: FilterTerm | null;
}) {
  const hrefFor = (ref: string) => recipesHref({ term: ref });
  return (
    <RecipeBrowser
      pills={termPills({ popular, taxonomy, selected, hrefFor })}
      recipes={list.items}
      status={tn("recipes.count", list.totalItems)}
      termHref={hrefFor}
      pagination={
        <RecipePagination page={list.page} totalPages={list.totalPages} term={selected?.ref ?? ""} />
      }
    />
  );
}
