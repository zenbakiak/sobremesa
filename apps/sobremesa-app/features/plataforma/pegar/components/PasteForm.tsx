"use client";

import { useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Media, Note } from "@sobremesa/shared";
import { toast } from "sonner";
import { useLive } from "@/lib/live";
import { t } from "@/lib/i18n";
import posthog from "posthog-js";
import { StaleNotice } from "../../editor/components/StaleNotice";
import { pasteHref } from "../links";
import type { AlbumRecipe } from "../recipe";
import { type PasteKind, pasteSchema, type PasteValues } from "../schema";
import { pasteMemory, type ServerState } from "../submit";
import { emptyValues, pasteErrors, valuesFrom } from "../values";
import { KindPicker } from "./KindPicker";
import { PasteFields } from "./PasteFields";
import { SentNotice } from "./SentNotice";

/** "Pegar un recuerdo" (PRD-11 §7) for a new memory (no `note`) or a draft with its `media`, filled once from them.
 *  Nothing is saved until "Pegar en el álbum"; then the note is saved as a draft, its files uploaded and it goes to
 *  review. A failure leaves the draft and the form as they are, ready to try again. */
export function PasteForm({
  recipe,
  authorId,
  note,
  media = [],
}: {
  recipe: AlbumRecipe;
  authorId: string;
  note?: Note;
  media?: Media[];
}) {
  const router = useRouter();
  const form = useForm<PasteValues>({
    defaultValues: note ? valuesFrom(note, media) : emptyValues(),
    resolver: zodResolver(pasteSchema),
  });
  const kind = useWatch({ control: form.control, name: "kind" });
  const server = useRef<ServerState>({
    note: note?.id,
    updated: note?.updated,
    media: [...media],
    uploaded: {},
  });
  const [step, setStep] = useState<string>();
  const [sent, setSent] = useState(false);
  const [stale, setStale] = useState(false);

  // Someone else (an editor, another tab) changed the draft: say so, never overwrite what is being written.
  useLive(note ? [{ collection: "notes", topic: note.id }] : [], (e) => {
    if ((e.record as Partial<Note>).updated !== server.current.updated) setStale(true);
  });

  const pick = (next: PasteKind) => {
    form.clearErrors();
    form.setValue("kind", next);
  };

  const save = async (values: PasteValues) => {
    setStep(t("pegarRecuerdo.saving"));
    try {
      await pasteMemory(values, { recipe: recipe.id, author: authorId }, server.current, (done, total) =>
        setStep(
          done < total ? t("pegarRecuerdo.uploading", { done: done + 1, total }) : t("pegarRecuerdo.sending"),
        ),
      );
      posthog.capture("memory_submitted", { memory_kind: values.kind });
      setSent(true);
    } catch (err) {
      const { fields, message } = pasteErrors(err, values.kind);
      const names = Object.keys(fields) as (keyof typeof fields)[];
      for (const name of names) form.setError(name, { type: "server", message: fields[name] });
      if (names.length) form.setFocus(names[0]);
      toast.error(t("pegarRecuerdo.sendError"), { description: message });
    } finally {
      setStep(undefined);
    }
  };

  const another = () => {
    if (note) return router.push(pasteHref(recipe.slug));
    server.current = { media: [], uploaded: {} };
    form.reset(emptyValues(kind));
    setSent(false);
  };

  return (
    <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
      {!sent && <KindPicker value={kind} onChange={pick} />}
      <section
        aria-labelledby="pegar-form-title"
        className="min-w-0 flex-1 rounded-xl border bg-papel p-5 md:p-10"
      >
        {sent ? (
          <SentNotice slug={recipe.slug} onAnother={another} />
        ) : (
          <FormProvider {...form}>
            {stale && <StaleNotice messages="memoryForm" />}
            <form
              noValidate
              aria-labelledby="pegar-form-title"
              onSubmit={(e) => void form.handleSubmit(save)(e)}
            >
              <PasteFields kind={kind} slug={recipe.slug} step={step} />
            </form>
          </FormProvider>
        )}
      </section>
    </div>
  );
}
