import Link from "next/link";
import { TermFilters } from "@/components/TermFilters";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { TaxonomyFilter } from "@/lib/taxonomy";

/** Taxonomy checkboxes of /recetas. A plain GET form: it works without JavaScript, puts the choice in the URL
 *  (`?terms=a&terms=b`) and starts again at page 1. A recipe must have every checked term. */
export function RecipeFilters({ filters, refs }: { filters: TaxonomyFilter[]; refs: string[] }) {
  return (
    <form action="/recetas" method="get" aria-label={t("recipes.filters")} className="flex flex-col gap-4">
      <div className="flex flex-col">
        <TermFilters filters={filters} refs={refs} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" size="lg" className="text-lg">
          {t("recipes.apply")}
        </Button>
        {refs.length > 0 && (
          <Link href="/recetas" className="text-lg text-secondary underline underline-offset-4">
            {t("recipes.clear")}
          </Link>
        )}
      </div>
    </form>
  );
}
