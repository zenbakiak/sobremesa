"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { LegalPage } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { EditorField } from "../../editor/components/EditorField";
import { MarkdownField } from "../../editor/components/MarkdownField";
import { StaleNotice } from "../../preguntas/components/StaleNotice";
import { faqErrors } from "../../preguntas/errors";
import { LEGAL_KEY, saveLegalPage } from "../queries";
import { BODY_MAX, type LegalValues, TITLE_MAX, legalSchema, legalValues } from "../schema";

type Name = keyof LegalValues;
const names = ["title", "body"] as const satisfies readonly Name[];
const asIs = (text: string) => text;

/** Edits the title and the Markdown of a legal page; its address (slug) stays. When the page changes elsewhere the
 *  form takes the new version if it has no changes, and otherwise offers to reload instead of overwriting them. */
export function LegalForm({ page: initial }: { page: LegalPage }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(initial);
  const [stale, setStale] = useState(false);
  const form = useForm<LegalValues>({
    resolver: zodResolver(legalSchema),
    defaultValues: legalValues(initial),
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  useLive([{ collection: "legal_pages", topic: initial.id }], (e) => {
    const fresh = e.record as unknown as LegalPage;
    if (e.action !== "delete" && fresh.updated === page.updated) return;
    if (e.action === "delete" || isDirty) return setStale(true);
    setPage(fresh);
    form.reset(legalValues(fresh));
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveLegalPage(initial.id, values);
    } catch (err) {
      const { fields, form: message } = faqErrors(err, names, {
        notAuthorized: t("legalAdmin.notAuthorizedBody"),
        notFound: t("legalAdmin.notFound"),
      });
      for (const [name, msg] of Object.entries(fields)) form.setError(name as Name, { message: msg });
      if (message) form.setError("root", { message });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: LEGAL_KEY });
    toast.success(t("legalAdmin.saved"));
    router.push("/plataforma/legales");
  });

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={onSubmit} className="flex w-full max-w-3xl flex-col gap-6">
        {stale && <StaleNotice message={t("legalAdmin.stale")} />}
        <p className="text-lg">{t("legalAdmin.address", { path: `/${page.slug}` })}</p>
        <EditorField id="legal-title" label={t("legalAdmin.pageTitle")} error={errors.title?.message}>
          {(a11y) => (
            <Input {...a11y} {...form.register("title")} maxLength={TITLE_MAX} className="h-11 text-base" />
          )}
        </EditorField>
        <MarkdownField
          name="body"
          label={t("legalAdmin.body")}
          hint={t("legalAdmin.bodyHint")}
          preview={asIs}
          max={BODY_MAX}
          gfm
        />
        {errors.root?.message && (
          <p role="alert" className="text-base font-medium">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" variant="secondary" disabled={isSubmitting} className="self-start">
          {isSubmitting ? t("form.saving") : t("form.save")}
        </Button>
      </form>
    </FormProvider>
  );
}
