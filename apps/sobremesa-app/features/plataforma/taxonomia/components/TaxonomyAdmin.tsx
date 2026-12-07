"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { Accordion } from "@/components/ui/accordion";
import {
  TAXONOMIES_KEY,
  TERMS_KEY,
  USAGE_KEY,
  saveTaxonomySort,
  saveVisibility,
  taxonomiesQuery,
  termsQuery,
  usageQuery,
  type VisibilityChange,
} from "../queries";
import { reorder, taxonomyOrder } from "../terms";
import { TaxonomyDialog } from "./TaxonomyDialog";
import { TaxonomyItem } from "./TaxonomyItem";

const keyOf = (change: VisibilityChange) => (change.collection === "taxonomies" ? TAXONOMIES_KEY : TERMS_KEY);

/** /plataforma/taxonomia (issues #152 and #154): Nueva clasificación, then every taxonomy, an accordion item each
 *  (closed, several open at once), the visible ones in their order (the public filters' one, which their arrows
 *  change) and then the hidden ones. Each holds its values and what uses each one, to create, edit, order, move, take
 *  off recipes and memories and delete them, and a box per taxonomy and value that shows or hides it in the public
 *  filters and on the recipes' chips. A box saves at once (optimistic) and goes back, with
 *  a notice, when the save fails. Refreshes itself when a taxonomy or a value changes elsewhere. */
export function TaxonomyAdmin() {
  const queryClient = useQueryClient();
  const taxonomies = useQuery(taxonomiesQuery());
  const terms = useQuery(termsQuery());
  const usage = useQuery(usageQuery());
  useLive([{ collection: "taxonomies" }, { collection: "terms" }], (e) => {
    if (e.record.collectionName === "taxonomies")
      return queryClient.invalidateQueries({ queryKey: TAXONOMIES_KEY });
    // A term's parent counts as a use of it.
    queryClient.invalidateQueries({ queryKey: TERMS_KEY });
    queryClient.invalidateQueries({ queryKey: USAGE_KEY });
  });

  const save = useMutation({
    mutationFn: saveVisibility,
    onMutate: async (change) => {
      const key = keyOf(change);
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<(Taxonomy | Term)[]>(key);
      queryClient.setQueryData<(Taxonomy | Term)[]>(key, (list) =>
        list?.map((item) => (item.id === change.id ? { ...item, ...change.patch } : item)),
      );
      return { before };
    },
    onError: (_err, change, context) => {
      queryClient.setQueryData(keyOf(change), context?.before);
      toast.error(t("taxonomyAdmin.saveError"));
    },
    onSettled: (_data, _err, change) => queryClient.invalidateQueries({ queryKey: keyOf(change) }),
  });
  const sort = useMutation({
    mutationFn: (changes: { id: string; sort: number }[]) => Promise.all(changes.map(saveTaxonomySort)),
    onError: () => toast.error(t("taxonomyAdmin.saveError")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TAXONOMIES_KEY }),
  });

  if (taxonomies.isError || terms.isError || usage.isError)
    return (
      <p role="alert" className="text-lg">
        {t("taxonomyAdmin.loadError")}
      </p>
    );
  if (!taxonomies.data || !terms.data || !usage.data)
    return (
      <p role="status" className="text-lg">
        {t("taxonomyAdmin.loading")}
      </p>
    );

  const ordered = taxonomyOrder(taxonomies.data);
  const visible = ordered.filter((x) => !x.hidden);
  return (
    <div className="flex flex-col gap-6">
      <TaxonomyDialog />
      <p className="text-base text-muted-foreground">{t("taxonomyAdmin.orderNote")}</p>
      <Accordion type="multiple" className="flex flex-col border-t">
        {ordered.map((taxonomy) => {
          const i = visible.indexOf(taxonomy);
          return (
            <TaxonomyItem
              key={taxonomy.id}
              taxonomy={taxonomy}
              terms={terms.data.filter((term) => term.taxonomy === taxonomy.id)}
              usage={usage.data}
              place={i < 0 ? undefined : { first: i === 0, last: i === visible.length - 1 }}
              sorting={sort.isPending}
              onChange={save.mutate}
              onSort={(step) => sort.mutate(reorder(visible, taxonomy.id, step))}
            />
          );
        })}
      </Accordion>
    </div>
  );
}
