"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Faq, FaqCategory } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { cn } from "@/lib/utils";
import posthog from "posthog-js";
import { EditorField } from "../../editor/components/EditorField";
import { MarkdownField } from "../../editor/components/MarkdownField";
import { faqErrors } from "../errors";
import { FAQS_KEY, saveFaq } from "../queries";
import { ANSWER_MAX, type FaqValues, QUESTION_MAX, faqSchema, faqValues } from "../schema";
import { StaleNotice } from "./StaleNotice";

type Name = keyof FaqValues;
const names = ["category", "question", "answer", "order", "active"] as const satisfies readonly Name[];
const asIs = (text: string) => text;
const control = "h-11 text-base";

/** Creates a question (in `category`, at `nextOrder`), or edits `faq`. When the question changes elsewhere the form
 *  takes the new version if it has no changes, and otherwise offers to reload instead of overwriting them. */
export function FaqForm({
  faq: initial,
  categories,
  category,
  nextOrder,
}: {
  faq?: Faq;
  categories: FaqCategory[];
  category?: string;
  nextOrder?: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [faq, setFaq] = useState(initial);
  const [stale, setStale] = useState(false);
  const form = useForm<FaqValues>({
    resolver: zodResolver(faqSchema),
    defaultValues: faqValues(initial, category, nextOrder),
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const id = initial?.id;

  useLive(id ? [{ collection: "faqs", topic: id }] : [], (e) => {
    const fresh = e.record as unknown as Faq;
    if (e.action !== "delete" && fresh.updated === faq?.updated) return;
    if (e.action === "delete" || isDirty) return setStale(true);
    setFaq(fresh);
    form.reset(faqValues(fresh));
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveFaq(values, id);
    } catch (err) {
      const { fields, form: message } = faqErrors(err, names);
      for (const [name, msg] of Object.entries(fields)) form.setError(name as Name, { message: msg });
      if (message) form.setError("root", { message });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: FAQS_KEY });
    posthog.capture("faq_saved", { action: id ? "updated" : "created", active: values.active });
    toast.success(t("faqAdmin.saved"));
    router.push("/plataforma/preguntas");
  });

  if (!categories.length) return <p className="text-lg">{t("faqAdmin.noCategories")}</p>;

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={onSubmit} className="flex w-full max-w-3xl flex-col gap-6">
        {stale && <StaleNotice message={t("faqAdmin.stale")} />}
        <EditorField id="faq-category" label={t("faqAdmin.category")} error={errors.category?.message}>
          {(a11y) => (
            <NativeSelect {...a11y} {...form.register("category")} className={control}>
              <NativeSelectOption value="">{t("faqAdmin.categoryPick")}</NativeSelectOption>
              {categories.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </EditorField>
        <EditorField id="faq-question" label={t("faqAdmin.question")} error={errors.question?.message}>
          {(a11y) => (
            <Input {...a11y} {...form.register("question")} maxLength={QUESTION_MAX} className={control} />
          )}
        </EditorField>
        <MarkdownField
          name="answer"
          label={t("faqAdmin.answer")}
          hint={t("faqAdmin.answerHint")}
          preview={asIs}
          max={ANSWER_MAX}
        />
        <EditorField
          id="faq-order"
          label={t("faqAdmin.order")}
          hint={t("faqAdmin.orderHint")}
          error={errors.order?.message}
        >
          {(a11y) => (
            <Input
              {...a11y}
              type="number"
              inputMode="numeric"
              step={1}
              {...form.register("order", { valueAsNumber: true })}
              className={cn(control, "max-w-40")}
            />
          )}
        </EditorField>
        <Controller
          control={form.control}
          name="active"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Switch id="faq-active" checked={field.value} onCheckedChange={field.onChange} />
              <FieldLabel htmlFor="faq-active" className="text-base">
                {t("faqAdmin.active")}
              </FieldLabel>
            </Field>
          )}
        />
        {errors.root?.message && (
          <p role="alert" className="text-base font-medium">
            {errors.root.message}
          </p>
        )}
        <Button
          type="submit"
          variant="secondary"
          size="lg"
          disabled={isSubmitting}
          className="self-start text-base"
        >
          {isSubmitting ? t("form.saving") : t(id ? "form.save" : "faqAdmin.create")}
        </Button>
      </form>
    </FormProvider>
  );
}
