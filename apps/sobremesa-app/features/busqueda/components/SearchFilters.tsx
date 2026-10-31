import Form from "next/form";
import Link from "next/link";
import { TermFilters } from "@/components/TermFilters";
import { Button } from "@/components/ui/button";
import { t, tn } from "@/lib/i18n";
import type { TaxonomyFilter } from "@/lib/taxonomy";
import { DIFFICULTIES, searchHref, type SearchState } from "../params";
import type { IngredientOption } from "../queries";

/** Filters of /buscar, a GET form that keeps the text. Unlike /recetas, any checked term of a taxonomy is enough
 *  and every taxonomy must match (GET /api/sobremesa/search); ingredients must all be in the recipe. */
export function SearchFilters({
  state,
  filters,
  ingredients,
}: {
  state: SearchState;
  filters: TaxonomyFilter[];
  ingredients: IngredientOption[];
}) {
  const chosen = state.ingredients.length;
  const filtered = state.refs.length > 0 || chosen > 0 || state.difficulty !== "";
  return (
    <Form action="/buscar" aria-label={t("search.filters")} className="flex flex-col gap-4">
      {state.q && <input type="hidden" name="q" value={state.q} />}
      <label className="flex flex-col gap-2 font-titulo text-xl font-semibold text-cafe italic">
        {t("recipe.difficulty")}
        <select
          name="difficulty"
          defaultValue={state.difficulty}
          className="h-11 rounded-md border border-input bg-background px-3 font-serif text-lg font-normal text-foreground not-italic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <option value="">{t("search.anyDifficulty")}</option>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {t(`difficulty.${d}`)}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col">
        {ingredients.length > 0 && (
          <details open={chosen > 0} className="border-b border-border">
            <summary className="flex cursor-pointer items-center justify-between gap-2 rounded-sm py-3 font-titulo text-xl font-semibold text-cafe italic">
              {t("search.ingredients")}
              {chosen > 0 && (
                <span className="font-serif text-base font-normal not-italic">
                  {tn("recipes.selected", chosen)}
                </span>
              )}
            </summary>
            <fieldset className="flex flex-col gap-1 pb-4">
              <legend className="pb-2 text-base text-muted-foreground">{t("search.ingredientsHint")}</legend>
              {ingredients.map((ing) => (
                <label key={ing.key} className="flex cursor-pointer items-center gap-3 py-1 text-lg">
                  <input
                    type="checkbox"
                    name="ingredients"
                    value={ing.key}
                    defaultChecked={state.ingredients.includes(ing.key)}
                    className="size-5 shrink-0 accent-secondary"
                  />
                  {ing.name}
                </label>
              ))}
            </fieldset>
          </details>
        )}
        {filters.length > 0 && (
          <p className="pt-4 text-base text-muted-foreground">{t("search.termsHint")}</p>
        )}
        <TermFilters filters={filters} refs={state.refs} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" size="lg" className="text-lg">
          {t("recipes.apply")}
        </Button>
        {filtered && (
          <Link
            href={searchHref({ q: state.q })}
            className="text-lg text-secondary underline underline-offset-4"
          >
            {t("recipes.clear")}
          </Link>
        )}
      </div>
    </Form>
  );
}
