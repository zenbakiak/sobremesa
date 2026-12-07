"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { label, t } from "@/lib/i18n";
import { EditorField } from "../../editor/components/EditorField";
import { StaleNotice } from "../../preguntas/components/StaleNotice";
import { taxonomyErrors } from "../errors";
import { TERMS_KEY, USAGE_KEY, saveTerm } from "../queries";
import { NAME_MAX, type TermValues, termSchema, termValues, changed } from "../schema";

type Name = keyof TermValues;
const names = ["name", "synonyms"] as const satisfies readonly Name[];

/** The button and dialog that add a term to `taxonomy` (last) or, with `term`, edit its name and search synonyms. */
export function TermDialog({ taxonomy, term }: { taxonomy: Taxonomy; term?: Term }) {
  const [open, setOpen] = useState(false);
  const taxonomyName = label(taxonomy.name);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {term ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t("taxonomyAdmin.editOf", { name: label(term.name) })}
          >
            {t("taxonomyAdmin.edit")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="self-start"
            aria-label={t("taxonomyAdmin.newTermIn", { name: taxonomyName })}
          >
            <PlusIcon aria-hidden />
            {t("taxonomyAdmin.newTerm")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(term ? "taxonomyAdmin.editTerm" : "taxonomyAdmin.newTerm")}</DialogTitle>
          <DialogDescription>{taxonomyName}</DialogDescription>
        </DialogHeader>
        <TermForm taxonomy={taxonomy.id} term={term} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted each time the dialog opens, so it takes the term's values once: a newer version that arrives while it is
 *  open (realtime) is announced, never written over the form. */
function TermForm({ taxonomy, term, onDone }: { taxonomy: string; term?: Term; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [opened] = useState(term);
  const form = useForm<TermValues>({ resolver: zodResolver(termSchema), defaultValues: termValues(term) });
  const { errors, isSubmitting } = form.formState;
  const prefix = `term-form-${term?.id ?? taxonomy}`;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveTerm(values, taxonomy, opened);
    } catch (err) {
      const { fields, form: message } = taxonomyErrors(err, names);
      for (const [n, msg] of Object.entries(fields)) form.setError(n as Name, { message: msg });
      if (message) form.setError("root", { message });
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: TERMS_KEY }),
      queryClient.invalidateQueries({ queryKey: USAGE_KEY }),
    ]);
    toast.success(t("taxonomyAdmin.termSaved"));
    onDone();
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      {opened && term && changed(termValues(opened), termValues(term)) && (
        <StaleNotice message={t("form.stale")} />
      )}
      <EditorField id={`${prefix}-name`} label={t("taxonomyAdmin.termName")} error={errors.name?.message}>
        {(a11y) => (
          <Input {...a11y} {...form.register("name")} maxLength={NAME_MAX} className="h-11 text-base" />
        )}
      </EditorField>
      <EditorField
        id={`${prefix}-synonyms`}
        label={t("taxonomyAdmin.synonyms")}
        hint={t("taxonomyAdmin.synonymsHint")}
        error={errors.synonyms?.message}
      >
        {(a11y) => <Input {...a11y} {...form.register("synonyms")} className="h-11 text-base" />}
      </EditorField>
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
          {isSubmitting ? t("form.saving") : t(opened ? "form.save" : "taxonomyAdmin.createTerm")}
        </Button>
      </DialogFooter>
    </form>
  );
}
