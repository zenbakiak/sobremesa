"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import {
  TAXONOMIES_KEY,
  TERMS_KEY,
  saveVisibility,
  taxonomiesQuery,
  termsQuery,
  type VisibilityChange,
} from "../queries";
import { TaxonomyItem } from "./TaxonomyItem";

const keyOf = (change: VisibilityChange) => (change.collection === "taxonomies" ? TAXONOMIES_KEY : TERMS_KEY);

/** /plataforma/taxonomia: every taxonomy in its order, each with its values, and a box per taxonomy and value that
 *  shows or hides it in the public filters and on the recipes' chips. A box saves at once (optimistic) and goes back,
 *  with a notice, when the save fails. Refreshes itself when a taxonomy or a value changes elsewhere. */
export function TaxonomyAdmin() {
  const queryClient = useQueryClient();
  const taxonomies = useQuery(taxonomiesQuery());
  const terms = useQuery(termsQuery());
  useLive([{ collection: "taxonomies" }, { collection: "terms" }], (e) =>
    queryClient.invalidateQueries({
      queryKey: e.record.collectionName === "taxonomies" ? TAXONOMIES_KEY : TERMS_KEY,
    }),
  );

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

  if (taxonomies.isError || terms.isError)
    return (
      <p role="alert" className="text-lg">
        {t("taxonomyAdmin.loadError")}
      </p>
    );
  if (!taxonomies.data || !terms.data)
    return (
      <p role="status" className="text-lg">
        {t("taxonomyAdmin.loading")}
      </p>
    );

  return (
    <div className="flex flex-col gap-14">
      {taxonomies.data.map((taxonomy) => (
        <TaxonomyItem
          key={taxonomy.id}
          taxonomy={taxonomy}
          terms={terms.data.filter((term) => term.taxonomy === taxonomy.id)}
          onChange={save.mutate}
        />
      ))}
    </div>
  );
}
