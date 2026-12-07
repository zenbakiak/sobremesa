"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { editorTaxonomyQuery } from "@/features/plataforma/editor/queries";
import { STATUSES } from "@/features/plataforma/params";
import { label, t, tn } from "@/lib/i18n";
import { batchRecipes, type BatchResult, type RecipeAction } from "../queries";
import { AuthorPicker, type PickedAuthor } from "./AuthorPicker";
import { BatchRun } from "./BatchRun";
import { type Option, SelectField } from "./SelectField";

const ACTIONS: RecipeAction[] = ["status", "add_term", "remove_term", "author"];

/** The batch bar of the recipes table, shown while some are selected: change their status (archiving included; there
 *  is no delete; back to draft takes them out of the table), add or remove a taxonomy value, or change their author. */
export function RecipeBatchBar({
  ids,
  onClear,
  onDone,
}: {
  ids: string[];
  onClear: () => void;
  onDone: (result: BatchResult) => void;
}) {
  const taxonomy = useQuery(editorTaxonomyQuery());
  const [action, setAction] = useState<RecipeAction>("status");
  const [value, setValue] = useState("");
  const [author, setAuthor] = useState<PickedAuthor | null>(null);

  const termOptions: Option[] = (taxonomy.data?.terms ?? []).map((x) => {
    const tax = taxonomy.data?.taxonomies.find((y) => y.id === x.taxonomy);
    return { value: x.id, label: `${label(tax?.name)}: ${label(x.name)}` };
  });
  // A recipe sent back to draft leaves this table (drafts are private): the confirmation says so.
  const options: Option[] =
    action === "status"
      ? STATUSES.map((s) => ({
          value: s,
          label: s === "draft" ? t("admin.batch.toDraft") : t(`recipeStatus.${s}`),
        }))
      : termOptions;
  const chosen = action === "author" ? (author?.id ?? "") : value;
  const chosenLabel =
    action === "author" ? (author?.name ?? "") : (options.find((o) => o.value === value)?.label ?? "");

  return (
    <section
      aria-label={t("admin.batch.label")}
      className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-muted p-4"
    >
      <p className="self-center font-medium">{tn("admin.batch.selected", ids.length)}</p>
      <SelectField
        label={t("admin.batch.action")}
        value={action}
        options={ACTIONS.map((a) => ({ value: a, label: t(`admin.batch.${a}`) }))}
        onChange={(a) => {
          setAction(a as RecipeAction);
          setValue("");
        }}
      />
      {action === "author" ? (
        <AuthorPicker label={t("admin.batch.value")} value={author} onChange={setAuthor} />
      ) : (
        <SelectField
          label={t("admin.batch.value")}
          value={value}
          empty={t("admin.batch.choose")}
          options={options}
          onChange={setValue}
        />
      )}
      <BatchRun
        count={ids.length}
        action={t(`admin.batch.${action}`)}
        value={chosenLabel}
        disabled={!chosen}
        run={() => batchRecipes({ ids, action, value: chosen })}
        onDone={onDone}
      />
      <Button type="button" variant="ghost" onClick={onClear}>
        {t("admin.batch.clear")}
      </Button>
    </section>
  );
}
