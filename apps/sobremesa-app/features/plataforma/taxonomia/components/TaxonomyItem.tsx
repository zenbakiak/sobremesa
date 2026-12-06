"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { AccordionContent, AccordionItem } from "@/components/ui/accordion";
import { label, t } from "@/lib/i18n";
import { TAXONOMIES_KEY, TERMS_KEY, deleteTaxonomy, saveTermSort, type VisibilityChange } from "../queries";
import { NO_USE, type TermUsage, reorder } from "../terms";
import { ConfirmDelete } from "./ConfirmDelete";
import { TaxonomyDialog } from "./TaxonomyDialog";
import { type Place, TaxonomyHeader } from "./TaxonomyHeader";
import { TermDialog } from "./TermDialog";
import { TermRow } from "./TermRow";

/** One taxonomy of /plataforma/taxonomia, an accordion item (issue #154): its TaxonomyHeader, always shown, and when
 *  open, Editar and Borrar (only without values), its values in order, each a TermRow, and Agregar valor. The values
 *  of a hidden taxonomy stay editable; they show again when it does. `place`, `sorting` and `onSort` move the taxonomy
 *  among the visible ones. */
export function TaxonomyItem({
  taxonomy,
  terms,
  usage,
  place,
  sorting,
  onChange,
  onSort,
}: {
  taxonomy: Taxonomy;
  terms: Term[];
  usage: TermUsage;
  place?: Place;
  sorting: boolean;
  onChange: (change: VisibilityChange) => void;
  onSort: (step: -1 | 1) => void;
}) {
  const queryClient = useQueryClient();
  const name = label(taxonomy.name);
  const id = `taxonomy-${taxonomy.id}`;
  const sortTerms = useMutation({
    mutationFn: (changes: { id: string; sort: number }[]) => Promise.all(changes.map(saveTermSort)),
    onError: () => toast.error(t("taxonomyAdmin.saveError")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TERMS_KEY }),
  });

  return (
    <AccordionItem value={taxonomy.id}>
      <TaxonomyHeader
        taxonomy={taxonomy}
        nameId={`${id}-name`}
        count={terms.length}
        place={place}
        sorting={sorting}
        onChange={onChange}
        onSort={onSort}
      />
      <AccordionContent aria-labelledby={`${id}-name`} className="flex flex-col gap-4 pt-2 pb-8">
        <p className="text-base text-muted-foreground">
          {t(taxonomy.multiple ? "taxonomyAdmin.isMultiple" : "taxonomyAdmin.isSingle")}
        </p>
        {taxonomy.description && <p className="text-base">{taxonomy.description}</p>}
        {taxonomy.hidden && (
          <p className="text-base text-muted-foreground">{t("taxonomyAdmin.hiddenNote")}</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <TaxonomyDialog taxonomy={taxonomy} />
          <ConfirmDelete
            label={t("taxonomyAdmin.deleteTaxonomyOf", { name })}
            title={t("taxonomyAdmin.deleteTaxonomyTitle", { name })}
            body={t("taxonomyAdmin.deleteTaxonomyBody")}
            blocked={terms.length ? t("taxonomyAdmin.taxonomyHasTerms") : undefined}
            done={t("taxonomyAdmin.taxonomyDeleted")}
            failed={t("taxonomyAdmin.taxonomyDeleteError")}
            onDelete={async () => {
              await deleteTaxonomy(taxonomy.id);
              await queryClient.invalidateQueries({ queryKey: TAXONOMIES_KEY });
            }}
          />
        </div>
        {terms.length ? (
          <fieldset className="flex flex-col">
            <legend className="mb-2 text-base text-muted-foreground">{t("taxonomyAdmin.terms")}</legend>
            <ul className="flex flex-col border-t">
              {terms.map((term, i) => (
                <TermRow
                  key={term.id}
                  term={term}
                  taxonomy={taxonomy}
                  terms={terms}
                  use={usage[term.id] ?? NO_USE}
                  first={i === 0}
                  last={i === terms.length - 1}
                  sorting={sortTerms.isPending}
                  onChange={onChange}
                  onSort={(step) => sortTerms.mutate(reorder(terms, term.id, step))}
                />
              ))}
            </ul>
          </fieldset>
        ) : (
          <p className="text-base text-muted-foreground">{t("taxonomyAdmin.noTerms")}</p>
        )}
        <TermDialog taxonomy={taxonomy} />
      </AccordionContent>
    </AccordionItem>
  );
}
