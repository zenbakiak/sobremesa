"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { FaqCategory } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { EditorField } from "../../editor/components/EditorField";
import { faqErrors } from "../errors";
import { CATEGORIES_KEY, saveCategory } from "../queries";
import { type CategoryValues, NAME_MAX, NAV_LABEL_MAX, categorySchema, categoryValues } from "../schema";
import { DeleteCategory } from "./DeleteCategory";
import { StaleNotice } from "./StaleNotice";

type Name = keyof CategoryValues;
const names = ["name", "nav_label", "order"] as const satisfies readonly Name[];

/** One category in a row (name, menu label, order) with Guardar and Borrar, or, without `category`, the row that
 *  adds one at `nextOrder`. When the category changes elsewhere the row takes the new version if it has no changes,
 *  and otherwise offers to reload instead of overwriting them. */
export function CategoryForm({
  category: initial,
  nextOrder,
}: {
  category?: FaqCategory;
  nextOrder?: number;
}) {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState(initial);
  const [stale, setStale] = useState(false);
  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: categoryValues(initial, nextOrder),
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const id = initial?.id;
  const prefix = `category-${id ?? "new"}`;

  useLive(id ? [{ collection: "faq_categories", topic: id }] : [], (e) => {
    const fresh = e.record as unknown as FaqCategory;
    if (e.action === "delete" || fresh.updated === category?.updated) return;
    if (isDirty) return setStale(true);
    setCategory(fresh);
    form.reset(categoryValues(fresh));
  });

  const onSubmit = form.handleSubmit(async (values) => {
    let saved: FaqCategory;
    try {
      saved = await saveCategory(values, id);
    } catch (err) {
      const { fields, form: message } = faqErrors(err, names);
      for (const [name, msg] of Object.entries(fields)) form.setError(name as Name, { message: msg });
      if (message) form.setError("root", { message });
      return;
    }
    if (id) {
      setCategory(saved);
      form.reset(categoryValues(saved));
    } else form.reset(categoryValues(undefined, saved.order + 1));
    await queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
    toast.success(t("faqAdmin.categorySaved"));
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label={category?.name ?? t("faqAdmin.newCategory")}
      className="flex flex-col gap-4 border-b py-5"
    >
      {stale && <StaleNotice message={t("faqAdmin.categoryStale")} />}
      <div className="grid gap-4 md:grid-cols-[2fr_1.5fr_7rem]">
        <EditorField id={`${prefix}-name`} label={t("faqAdmin.categoryName")} error={errors.name?.message}>
          {(a11y) => (
            <Input {...a11y} {...form.register("name")} maxLength={NAME_MAX} className="h-11 text-base" />
          )}
        </EditorField>
        <EditorField
          id={`${prefix}-nav`}
          label={t("faqAdmin.navLabel")}
          hint={t("faqAdmin.navLabelHint")}
          error={errors.nav_label?.message}
        >
          {(a11y) => (
            <Input
              {...a11y}
              {...form.register("nav_label")}
              maxLength={NAV_LABEL_MAX}
              className="h-11 text-base"
            />
          )}
        </EditorField>
        <EditorField id={`${prefix}-order`} label={t("faqAdmin.categoryOrder")} error={errors.order?.message}>
          {(a11y) => (
            <Input
              {...a11y}
              type="number"
              inputMode="numeric"
              step={1}
              {...form.register("order", { valueAsNumber: true })}
              className="h-11 text-base"
            />
          )}
        </EditorField>
      </div>
      {errors.root?.message && (
        <p role="alert" className="text-base font-medium">
          {errors.root.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          type="submit"
          variant="secondary"
          disabled={isSubmitting}
          aria-label={category ? t("faqAdmin.saveCategoryOf", { name: category.name }) : undefined}
        >
          {isSubmitting ? t("form.saving") : t(id ? "faqAdmin.saveCategory" : "faqAdmin.createCategory")}
        </Button>
        {category && <DeleteCategory category={category} />}
      </div>
    </form>
  );
}
