"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Taxonomy } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { EditorField } from "../../editor/components/EditorField";
import { StaleNotice } from "../../preguntas/components/StaleNotice";
import { taxonomyErrors } from "../errors";
import { TAXONOMIES_KEY, saveTaxonomy } from "../queries";
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  type TaxonomyValues,
  taxonomySchema,
  taxonomyValues,
  changed,
} from "../schema";

type Name = keyof TaxonomyValues;
const names = ["name", "description", "multiple"] as const satisfies readonly Name[];

/** Mounted each time the dialog opens, so it takes the taxonomy's values once: a newer version that arrives while it
 *  is open (realtime) is announced, never written over the form. */
export function TaxonomyForm({ taxonomy, onDone }: { taxonomy?: Taxonomy; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [opened] = useState(taxonomy);
  const form = useForm<TaxonomyValues>({
    resolver: zodResolver(taxonomySchema),
    defaultValues: taxonomyValues(taxonomy),
  });
  const { errors, isSubmitting } = form.formState;
  const prefix = `taxonomy-form-${taxonomy?.id ?? "new"}`;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveTaxonomy(values, opened);
    } catch (err) {
      const { fields, form: message } = taxonomyErrors(err, names);
      for (const [n, msg] of Object.entries(fields)) form.setError(n as Name, { message: msg });
      if (message) form.setError("root", { message });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: TAXONOMIES_KEY });
    toast.success(t("taxonomyAdmin.taxonomySaved"));
    onDone();
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      {opened && taxonomy && changed(taxonomyValues(opened), taxonomyValues(taxonomy)) && (
        <StaleNotice message={t("form.stale")} />
      )}
      <EditorField id={`${prefix}-name`} label={t("taxonomyAdmin.taxonomyName")} error={errors.name?.message}>
        {(a11y) => (
          <Input {...a11y} {...form.register("name")} maxLength={NAME_MAX} className="h-11 text-base" />
        )}
      </EditorField>
      <EditorField
        id={`${prefix}-description`}
        label={t("taxonomyAdmin.description")}
        hint={t("taxonomyAdmin.descriptionHint")}
        error={errors.description?.message}
      >
        {(a11y) => (
          <Textarea
            {...a11y}
            {...form.register("description")}
            maxLength={DESCRIPTION_MAX}
            className="text-base"
          />
        )}
      </EditorField>
      <Controller
        control={form.control}
        name="multiple"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox
              id={`${prefix}-multiple`}
              checked={field.value}
              onCheckedChange={(on) => field.onChange(on === true)}
              aria-describedby={`${prefix}-multiple-hint`}
              className="size-5"
            />
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor={`${prefix}-multiple`} className="text-base">
                {t("taxonomyAdmin.multiple")}
              </FieldLabel>
              <FieldDescription id={`${prefix}-multiple-hint`} className="text-sm">
                {t("taxonomyAdmin.multipleHint")}
              </FieldDescription>
            </div>
          </Field>
        )}
      />
      {errors.root?.message && (
        <p role="alert" className="text-base font-medium text-destructive">
          {errors.root.message}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("taxonomyAdmin.cancel")}
        </Button>
        <Button type="submit" variant="secondary" disabled={isSubmitting}>
          {isSubmitting ? t("form.saving") : t(opened ? "form.save" : "taxonomyAdmin.createTaxonomy")}
        </Button>
      </DialogFooter>
    </form>
  );
}
