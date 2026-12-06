"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { label, t } from "@/lib/i18n";
import { TAXONOMIES_KEY, TERMS_KEY, deleteTaxonomy, saveTermSort, type VisibilityChange } from "../queries";
import { NO_USE, type TermUsage, reorder } from "../terms";
import { ConfirmDelete } from "./ConfirmDelete";
import { TaxonomyDialog } from "./TaxonomyDialog";
import { TermDialog } from "./TermDialog";
import { TermRow } from "./TermRow";

/** One taxonomy of /plataforma/taxonomia: its name, its box ("Visible" = not `hidden`), Editar and Borrar (only
 *  without values), then its values in order, each a TermRow, and Agregar valor. The values of a hidden taxonomy stay
 *  editable; they show again when it does. */
export function TaxonomyItem({
  taxonomy,
  terms,
  usage,
  onChange,
}: {
  taxonomy: Taxonomy;
  terms: Term[];
  usage: TermUsage;
  onChange: (change: VisibilityChange) => void;
}) {
  const queryClient = useQueryClient();
  const name = label(taxonomy.name);
  const id = `taxonomy-${taxonomy.id}`;
  const sort = useMutation({
    mutationFn: (changes: { id: string; sort: number }[]) => Promise.all(changes.map(saveTermSort)),
    onError: () => toast.error(t("taxonomyAdmin.saveError")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TERMS_KEY }),
  });

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-2">
        <div className="flex flex-col gap-1">
          <h2 id={`${id}-title`} className="font-titulo text-2xl font-bold text-cafe">
            {name}
          </h2>
          <p className="text-base text-muted-foreground">
            {t(taxonomy.multiple ? "taxonomyAdmin.isMultiple" : "taxonomyAdmin.isSingle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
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
      </div>
      {taxonomy.description && <p className="text-base">{taxonomy.description}</p>}
      {taxonomy.hidden && <p className="text-base text-muted-foreground">{t("taxonomyAdmin.hiddenNote")}</p>}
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
                sorting={sort.isPending}
                onChange={onChange}
                onSort={(step) => sort.mutate(reorder(terms, term.id, step))}
              />
            ))}
          </ul>
        </fieldset>
      ) : (
        <p className="text-base text-muted-foreground">{t("taxonomyAdmin.noTerms")}</p>
      )}
      <TermDialog taxonomy={taxonomy} />
    </section>
  );
}
