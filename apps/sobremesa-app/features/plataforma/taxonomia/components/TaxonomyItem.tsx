"use client";

import type { Taxonomy, Term } from "@sobremesa/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { label, t } from "@/lib/i18n";
import type { VisibilityChange } from "../queries";

/** One taxonomy of /plataforma/taxonomia: its name, its box ("Visible" = not `hidden`) and a box per value
 *  ("Visible" = `active`). The values of a hidden taxonomy stay editable; they show again when it does. */
export function TaxonomyItem({
  taxonomy,
  terms,
  onChange,
}: {
  taxonomy: Taxonomy;
  terms: Term[];
  onChange: (change: VisibilityChange) => void;
}) {
  const name = label(taxonomy.name);
  const id = `taxonomy-${taxonomy.id}`;
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-2">
        <h2 id={`${id}-title`} className="font-titulo text-2xl font-bold text-cafe">
          {name}
        </h2>
        <div className="flex items-center gap-3">
          <Checkbox
            id={id}
            checked={!taxonomy.hidden}
            onCheckedChange={(on) =>
              onChange({ collection: "taxonomies", id: taxonomy.id, patch: { hidden: on !== true } })
            }
            className="size-5 bg-background"
          />
          <Label htmlFor={id} className="font-cuenta text-base">
            {t("taxonomyAdmin.taxonomyVisible", { name })}
          </Label>
        </div>
      </div>
      {taxonomy.hidden && <p className="text-base text-muted-foreground">{t("taxonomyAdmin.hiddenNote")}</p>}
      {terms.length ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-base text-muted-foreground">{t("taxonomyAdmin.terms")}</legend>
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {terms.map((term) => {
              const termId = `term-${term.id}`;
              return (
                <div key={term.id} className="flex items-center gap-3">
                  <Checkbox
                    id={termId}
                    checked={term.active}
                    onCheckedChange={(on) =>
                      onChange({ collection: "terms", id: term.id, patch: { active: on === true } })
                    }
                    className="size-5 bg-background"
                  />
                  <Label htmlFor={termId} className="font-cuenta text-base font-normal">
                    {label(term.name)}
                  </Label>
                </div>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <p className="text-base text-muted-foreground">{t("taxonomyAdmin.noTerms")}</p>
      )}
    </section>
  );
}
