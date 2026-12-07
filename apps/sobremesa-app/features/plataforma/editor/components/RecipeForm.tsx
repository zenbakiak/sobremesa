"use client";

import { useEffect, useRef, useState } from "react";
import { SaveIcon } from "lucide-react";
import { FormProvider, type Resolver, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Recipe } from "@sobremesa/shared";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { t } from "@/lib/i18n";
import { RECIPES } from "../../kinds";
import { reviewErrors } from "../review-errors";
import {
  ADMIN_FIELDS,
  adminSchema,
  firstInvalidStep,
  type RecipeValues,
  STEP_FIELDS,
  STEP_SCHEMAS,
} from "../schemas";
import { AUTOSAVE_TOAST } from "../useAutosave";
import { useRecipeDraft } from "../useRecipeDraft";
import { EMPTY_VALUES, type TermOptions, valuesFrom } from "../values";
import { FieldLookContext } from "./EditorField";
import { RecipeStepper } from "./RecipeStepper";
import { RecipeTips } from "./RecipeTips";
import { StaleNotice } from "./StaleNotice";
import { StatusNotice } from "./StatusNotice";
import { StepDish } from "./StepDish";
import { StepNav } from "./StepNav";
import { StepPreparation } from "./StepPreparation";
import { StepStory } from "./StepStory";

const STEPS = [1, 2, 3].map((n) => ({
  title: t(`recipeForm.step${n}.title`),
  description: t(`recipeForm.step${n}.description`),
}));

/** The recipe stepper (PRD-07 §3, look of PRD-15) for a new recipe (`recipe` null) or a stored one, filled once from it. Each step
 *  is validated with its own schema; only drafts are edited. In an admin's drawer (`anyStatus`) it is one column with
 *  every field (and the slug), no steps, and a «Guardar» that checks them all. */
export function RecipeForm({
  recipe,
  options,
  authorId,
  anyStatus = false,
  onDirtyChange,
}: {
  recipe: Recipe | null;
  options: TermOptions;
  authorId: string;
  /** An admin's drawer (PRD-25): every status is editable and saving keeps it; nothing here changes the status (that
   *  is the table's batches), so neither the status notice nor «Enviar a revisión» shows. The drawer's title is the
   *  only heading: no tips nor steps, and nothing is saved until «Guardar». */
  anyStatus?: boolean;
  /** Whether something typed is not saved yet (the drawer asks before dropping it). */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [initial] = useState(() => (recipe ? valuesFrom(recipe, options) : EMPTY_VALUES));
  const [step, setStep] = useState(initial.wizard_step - 1);
  const stepRef = useRef(step);
  const focusError = useRef(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const form = useForm<RecipeValues>({
    defaultValues: initial,
    mode: "onTouched",
    // The open step's schema: moving on checks only what the person sees. The drawer checks everything.
    resolver: ((values, ctx, opts) =>
      (
        zodResolver(
          anyStatus ? adminSchema(initial.slug !== "") : STEP_SCHEMAS[stepRef.current],
        ) as unknown as Resolver<RecipeValues>
      )(values, ctx, opts)) as Resolver<RecipeValues>,
  });
  const draft = useRecipeDraft(recipe, authorId, form, anyStatus);
  const { editable, meta } = draft;

  // A field showing an error (a failed "Siguiente", the server) is checked again as it is typed, touched or not.
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ name, type }) => {
          const field = name as keyof RecipeValues | undefined;
          if (field && type === "change" && form.getFieldState(field).error) void form.trigger(field);
        },
      }),
    [form],
  );

  useEffect(
    () =>
      onDirtyChange &&
      form.subscribe({
        formState: { isDirty: true },
        callback: ({ isDirty }) => onDirtyChange(!!isDirty),
      }),
    [form, onDirtyChange],
  );

  // After moving to a step because of its errors, focus the first one (its fields exist only now).
  useEffect(() => {
    if (!focusError.current) return;
    focusError.current = false;
    const field = STEP_FIELDS[step].find((f) => form.getFieldState(f).error);
    if (field) document.getElementById(`recipe-${field}`)?.focus();
  }, [step, form]);

  const goTo = (i: number, showErrors = false) => {
    stepRef.current = i;
    focusError.current = showErrors;
    setStep(i);
    if (editable) {
      form.setValue("wizard_step", i + 1);
      void draft.flush();
    }
  };

  const next = async () => {
    if (!editable || (await form.trigger(undefined, { shouldFocus: true }))) goTo(step + 1);
  };

  const send = async () => {
    const invalid = firstInvalidStep(form.getValues());
    if (invalid >= 0) {
      stepRef.current = invalid; // validate with that step's schema, then show it
      await form.trigger();
      goTo(invalid, true);
      return;
    }
    setSending(true);
    try {
      await draft.moveTo("in_review");
      track("recipe_submitted_for_review", { is_new_recipe: recipe === null });
    } catch (err) {
      const { fields, message, step: errorStep } = reviewErrors(err);
      for (const [field, msg] of Object.entries(fields))
        form.setError(field as keyof RecipeValues, { type: "server", message: msg });
      if (errorStep >= 0) goTo(errorStep, true);
      await draft.flush(); // the step's own save toasts too: this error goes last, over it
      toast.error(t("recipeForm.sendError"), { id: AUTOSAVE_TOAST, description: message });
    } finally {
      setSending(false);
    }
  };

  /** The drawer's «Guardar»: everything valid, then the changed fields; the first field with an error (ours or the
   *  server's) gets the focus. */
  const save = async () => {
    if (await form.trigger()) {
      const sent = form.getValues();
      setSaving(true);
      try {
        await draft.flush();
      } finally {
        setSaving(false);
      }
      // All saved: what was sent is the new clean state (nothing to lose on closing).
      if (!ADMIN_FIELDS.some((f) => form.getFieldState(f).error)) form.reset(sent, { keepValues: true });
    }
    const field = ADMIN_FIELDS.find((f) => form.getFieldState(f).error);
    const el = field && document.getElementById(`recipe-${field}`);
    if (!el) return;
    el.focus();
    el.scrollIntoView?.({ block: "center" });
  };

  const owner = meta ? { collectionId: meta.collectionId, id: meta.id } : undefined;

  const fields = (
    <FieldLookContext value="pregunta">
      {(anyStatus || step === 0) && <StepDish options={options} slug={anyStatus} />}
      {(anyStatus || step === 1) && <StepPreparation owner={owner} />}
      {(anyStatus || step === 2) && <StepStory owner={owner} editable={editable} />}
    </FieldLookContext>
  );
  return (
    <FormProvider {...form}>
      <div className="flex flex-col gap-12">
        {!anyStatus && <RecipeTips />}
        {draft.stale && <StaleNotice messages="recipeForm" />}
        {!anyStatus && meta && meta.status !== "draft" && (
          <StatusNotice kind={RECIPES} record={{ ...meta, status: meta.status }} onMove={draft.moveTo} />
        )}
        <form
          noValidate
          aria-label={t("recipeForm.label")}
          onSubmit={(e) => {
            e.preventDefault();
            if (anyStatus) void save();
            else if (step < STEPS.length - 1) void next();
          }}
        >
          {anyStatus ? (
            <div className="flex flex-col gap-10">
              <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-10">
                {fields}
              </fieldset>
              {/* Always at hand at the bottom of the drawer, however long the recipe. */}
              <div className="sticky bottom-0 flex justify-end border-t border-border bg-background py-4">
                <Button type="submit" disabled={saving} variant="acento" size="lg">
                  {saving ? t("recipeForm.saving") : t("recipeForm.save")}
                  <SaveIcon aria-hidden />
                </Button>
              </div>
            </div>
          ) : (
            <RecipeStepper
              steps={STEPS}
              active={step}
              canOpen={(i) => i < step || !editable}
              onOpen={(i) => goTo(i)}
            >
              {/* On the page's background, no card around (PRD-15). */}
              <fieldset disabled={!editable || sending} className="flex min-w-0 flex-col gap-10">
                <legend className="sr-only">{STEPS[step].title}</legend>
                {fields}
              </fieldset>
              <StepNav
                step={step}
                last={STEPS.length - 1}
                canSend={editable}
                sending={sending}
                onBack={() => goTo(step - 1)}
                onNext={next}
                onSend={send}
              />
            </RecipeStepper>
          )}
        </form>
      </div>
    </FormProvider>
  );
}
