import { ActiveFilters } from "@/components/ActiveFilters";
import { FilterSheet } from "@/components/FilterSheet";
import { RecipeGrid } from "@/components/RecipeGrid";
import { SectionHeading } from "@/components/SectionHeading";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { FilterTerm, TaxonomyFilter } from "@/lib/taxonomy";
import { recipesHref } from "../filters";
import type { RecipePage } from "../queries";
import { RecipeFilters } from "./RecipeFilters";
import { RecipePagination } from "./RecipePagination";

/** /recetas: heading, filters (a sidebar on wide screens, a sheet on phones), active filters, cards and pages. */
export function RecipeList({
  list,
  filters,
  active,
}: {
  list: RecipePage;
  filters: TaxonomyFilter[];
  active: FilterTerm[];
}) {
  const refs = active.map((term) => term.ref);
  const form = <RecipeFilters filters={filters} refs={refs} />;
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-10 px-5 pt-12 pb-20 md:px-15">
      <SectionHeading as="h1" id="recetas" title={t("recipes.title")} subtitle={t("recipes.subtitle")} />
      <div className={cn("grid gap-10", filters.length > 0 && "lg:grid-cols-[17rem_1fr]")}>
        {filters.length > 0 && <aside className="hidden lg:block">{form}</aside>}
        <section aria-labelledby="recetas-resultados" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id="recetas-resultados" className="text-lg text-muted-foreground">
              {t("recipes.count", { n: list.totalItems })}
            </h2>
            {filters.length > 0 && (
              <div className="lg:hidden">
                <FilterSheet count={active.length}>{form}</FilterSheet>
              </div>
            )}
          </div>
          <ActiveFilters
            active={active.map((term) => ({
              key: term.ref,
              name: term.name,
              href: recipesHref({ refs: refs.filter((ref) => ref !== term.ref) }),
            }))}
          />
          {list.items.length > 0 ? (
            <RecipeGrid recipes={list.items} />
          ) : (
            <p className="text-xl text-cafe italic">
              {active.length > 0 ? t("recipes.emptyFiltered") : t("recipes.empty")}
            </p>
          )}
          <RecipePagination page={list.page} totalPages={list.totalPages} refs={refs} />
        </section>
      </div>
    </div>
  );
}
