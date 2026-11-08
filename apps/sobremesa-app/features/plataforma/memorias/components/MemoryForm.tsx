"use client";

import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Note } from "@sobremesa/shared";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { MEMORIES } from "../../kinds";
import { StaleNotice } from "../../editor/components/StaleNotice";
import { StatusNotice } from "../../editor/components/StatusNotice";
import { fieldErrors } from "../../editor/review-errors";
import { AUTOSAVE_TOAST } from "../../editor/useAutosave";
import { useDraft } from "../../editor/useDraft";
import { same, type TermOptions } from "../../editor/values";
import { type MemoryField, type MemoryValues, memorySchema, savable } from "../schemas";
import { EMPTY_VALUES, otherTerms, patchFor, storedValues, valuesFrom } from "../values";
import { MediaList } from "./MediaList";
import { MemoryFields } from "./MemoryFields";

const FIELDS = Object.keys(EMPTY_VALUES) as MemoryField[];

/** The memory form (PRD-07 §6) for a new memory (`note` null) or a stored one, filled once from it. It saves by
 *  itself like the recipe stepper; only drafts are edited. */
export function MemoryForm({
  note,
  options,
  authorId,
}: {
  note: Note | null;
  options: TermOptions;
  authorId: string;
}) {
  const [initial] = useState(() => (note ? valuesFrom(note, options) : EMPTY_VALUES));
  const [sending, setSending] = useState(false);
  const form = useForm<MemoryValues>({
    defaultValues: initial,
    mode: "onTouched",
    resolver: zodResolver(memorySchema),
  });
  const extraTerms = useRef(note ? otherTerms(note, initial) : []);
  const draft = useDraft({
    kind: MEMORIES,
    record: note,
    authorId,
    form,
    savable,
    same,
    stored: storedValues(note, form.getValues()),
    patch: (changed, values) => patchFor(changed, values, extraTerms.current),
  });
  const { editable, meta } = draft;

  const send = async () => {
    if (!(await form.trigger(undefined, { shouldFocus: true }))) return;
    setSending(true);
    try {
      await draft.moveTo("in_review");
    } catch (err) {
      const { fields, message } = fieldErrors(err, (name) =>
        FIELDS.includes(name as MemoryField) ? (name as MemoryField) : undefined,
      );
      const names = Object.keys(fields) as MemoryField[];
      for (const field of names) form.setError(field, { type: "server", message: fields[field] });
      if (names.length) form.setFocus(names[0]);
      toast.error(t("recipeForm.sendError"), { id: AUTOSAVE_TOAST, description: message });
    } finally {
      setSending(false);
    }
  };

  return (
    <FormProvider {...form}>
      <div className="flex flex-col gap-8">
        {draft.stale && <StaleNotice messages="memoryForm" />}
        {meta && meta.status !== "draft" && (
          <StatusNotice kind={MEMORIES} record={{ ...meta, status: meta.status }} onMove={draft.moveTo} />
        )}
        <form noValidate aria-label={t("memoryForm.label")} onSubmit={(e) => e.preventDefault()}>
          <fieldset
            disabled={!editable || sending}
            className="flex min-w-0 flex-col gap-8 rounded-xl border bg-card p-5 md:p-8"
          >
            <legend className="sr-only">{t("memoryForm.label")}</legend>
            <MemoryFields
              options={options}
              authorId={authorId}
              owner={meta ? { collectionId: meta.collectionId, id: meta.id } : undefined}
              recipeTitle={note?.expand?.recipe?.title}
            />
            <MediaList noteId={meta?.id} />
          </fieldset>
          {editable && (
            <div className="mt-6 flex justify-end">
              <Button type="button" size="lg" className="text-lg" disabled={sending} onClick={send}>
                {t(sending ? "recipeForm.sending" : "recipeForm.send")}
              </Button>
            </div>
          )}
        </form>
      </div>
    </FormProvider>
  );
}
