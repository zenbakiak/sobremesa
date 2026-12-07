"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { STATUSES } from "@/features/plataforma/params";
import { editorTaxonomyQuery } from "@/features/plataforma/editor/queries";
import { label as i18nLabel, t } from "@/lib/i18n";
import type { RecipeListState } from "../params";
import { AuthorPicker } from "./AuthorPicker";
import { SearchField } from "./SearchField";
import { SelectField } from "./SelectField";

/** Search, status, author, taxonomy and its values of the recipes table. Every change goes to the URL (`onChange`) and
 *  back to page 1. `authorName`: the chosen author's name when the page knows it (the URL only has the id). */
export function RecipeFilters({
  state,
  authorName,
  onChange,
}: {
  state: RecipeListState;
  authorName: string;
  onChange: (patch: Partial<RecipeListState>) => void;
}) {
  const taxonomy = useQuery(editorTaxonomyQuery());
  const terms = taxonomy.data?.terms.filter((x) => x.taxonomy === state.taxonomy) ?? [];
  const toggle = (id: string, on: boolean) =>
    onChange({ terms: on ? [...state.terms, id] : state.terms.filter((x) => x !== id) });
  return (
    <section aria-label={t("admin.filters")} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <SearchField label={t("admin.recipes.search")} value={state.q} onSearch={(q) => onChange({ q })} />
        <SelectField
          label={t("admin.filter.status")}
          value={state.status}
          empty={t("admin.filter.all")}
          options={STATUSES.map((s) => ({ value: s, label: t(`recipeStatus.${s}`) }))}
          onChange={(v) => onChange({ status: v as RecipeListState["status"] })}
        />
        <SelectField
          label={t("admin.filter.taxonomy")}
          value={state.taxonomy}
          empty={t("admin.filter.all")}
          options={(taxonomy.data?.taxonomies ?? []).map((x) => ({ value: x.id, label: i18nLabel(x.name) }))}
          onChange={(v) => onChange({ taxonomy: v, terms: [] })}
        />
        <AuthorPicker
          label={t("admin.filter.author")}
          value={state.author ? { id: state.author, name: authorName || state.author } : null}
          onChange={(a) => onChange({ author: a?.id ?? "" })}
        />
        {(state.q || state.status || state.author || state.taxonomy) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onChange({ q: "", status: "", author: "", taxonomy: "", terms: [] })}
          >
            {t("admin.filter.clear")}
          </Button>
        )}
      </div>
      {terms.length > 0 && (
        <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
          <legend className="mb-2 text-sm font-medium">{t("admin.filter.terms")}</legend>
          {terms.map((x) => (
            <Label key={x.id} className="font-normal">
              <Checkbox checked={state.terms.includes(x.id)} onCheckedChange={(v) => toggle(x.id, !!v)} />
              {i18nLabel(x.name)}
            </Label>
          ))}
        </fieldset>
      )}
    </section>
  );
}
