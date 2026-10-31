import { tn } from "@/lib/i18n";
import type { TaxonomyFilter } from "@/lib/taxonomy";

/** Taxonomy checkboxes (`name="terms"`) for a GET filter form, one collapsible group per taxonomy; groups with a
 *  checked term start open. How the terms combine is up to the page that reads them. */
export function TermFilters({ filters, refs }: { filters: TaxonomyFilter[]; refs: string[] }) {
  const shown = new Set(filters.flatMap((tax) => tax.terms.map((term) => term.ref)));
  // Chosen terms that have no checkbox (inactive ones a recipe links to) survive a new submit.
  const hidden = refs.filter((ref) => !shown.has(ref));
  return (
    <>
      {hidden.map((ref) => (
        <input key={ref} type="hidden" name="terms" value={ref} />
      ))}
      {filters.map((tax) => {
        const chosen = tax.terms.filter((term) => refs.includes(term.ref)).length;
        return (
          <details key={tax.key} open={chosen > 0} className="group border-b border-border">
            <summary className="flex cursor-pointer items-center justify-between gap-2 rounded-sm py-3 font-titulo text-xl font-semibold text-cafe italic">
              {tax.name}
              {chosen > 0 && (
                <span className="font-serif text-base font-normal not-italic">
                  {tn("recipes.selected", chosen)}
                </span>
              )}
            </summary>
            <fieldset className="flex flex-col gap-1 pb-4">
              <legend className="sr-only">{tax.name}</legend>
              {tax.terms.map((term) => (
                <label key={term.ref} className="flex cursor-pointer items-center gap-3 py-1 text-lg">
                  <input
                    type="checkbox"
                    name="terms"
                    value={term.ref}
                    defaultChecked={refs.includes(term.ref)}
                    className="size-5 shrink-0 accent-secondary"
                  />
                  {term.name}
                </label>
              ))}
            </fieldset>
          </details>
        );
      })}
    </>
  );
}
