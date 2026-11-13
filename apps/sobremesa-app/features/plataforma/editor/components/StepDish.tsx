"use client";

import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { label, t } from "@/lib/i18n";
import { SUMMARY_MAX, type RecipeValues } from "../schemas";
import type { TermOptions } from "../values";
import { EditorField } from "./EditorField";
import { MarkdownField } from "./MarkdownField";
import { ServingsField } from "./ServingsField";
import { TermChecks } from "./TermChecks";

const MORE: (keyof RecipeValues)[] = ["prep_minutes", "cook_minutes", "dish_types"];

/** Step 1: name, servings, state and municipality (one row), occasions and summary; times and dish type under
 *  "Más opciones…". */
export function StepDish({ options }: { options: TermOptions }) {
  const form = useFormContext<RecipeValues>();
  const { errors } = form.formState;
  const region = useWatch({ control: form.control, name: "region" });
  const municipalities = options.municipalities(region);
  const [moreOpen, setMoreOpen] = useState(false);
  // "Más opciones…" stays open while one of its fields has an error, so the error can be seen.
  const open = moreOpen || MORE.some((f) => errors[f]);

  // Registered in the order of the page: a failed "Siguiente" focuses the first field with an error.
  const titleField = form.register("title");
  const regionField = form.register("region", {
    onChange: () => form.setValue("municipality", "", { shouldDirty: true }),
  });

  /** Minutes are whole numbers: whatever is not a digit never reaches the field. */
  const minutesField = (name: "prep_minutes" | "cook_minutes") => {
    const field = form.register(name);
    return {
      ...field,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        e.target.value = e.target.value.replace(/\D/g, "");
        return field.onChange(e);
      },
    };
  };

  return (
    <>
      <EditorField id="recipe-title" label={t("recipeForm.title")} error={errors.title?.message}>
        {(a11y) => <Input {...a11y} {...titleField} className="h-11 bg-background text-lg md:text-lg" />}
      </EditorField>
      <ServingsField />
      {/* NativeSelect's wrapper is `w-fit`; `*:w-full` makes each select fill its column. */}
      <div className="grid gap-6 sm:grid-cols-2">
        <EditorField id="recipe-region" label={t("recipeForm.region")} error={errors.region?.message}>
          {(a11y) => (
            <div className="*:w-full">
              <NativeSelect {...a11y} {...regionField} className="h-11 w-full bg-background text-lg">
                <NativeSelectOption value="">{t("recipeForm.regionPlaceholder")}</NativeSelectOption>
                {options.states.map((s) => (
                  <NativeSelectOption key={s.id} value={s.id}>
                    {label(s.name)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
        </EditorField>
        <EditorField
          id="recipe-municipality"
          label={t("recipeForm.municipality")}
          hint={municipalities.length ? undefined : t("recipeForm.municipalityNone")}
        >
          {(a11y) => (
            <div className="*:w-full">
              <NativeSelect
                {...a11y}
                {...form.register("municipality")}
                disabled={!municipalities.length}
                className="h-11 w-full bg-background text-lg"
              >
                <NativeSelectOption value="">{t("recipeForm.municipalityPlaceholder")}</NativeSelectOption>
                {municipalities.map((m) => (
                  <NativeSelectOption key={m.id} value={m.id}>
                    {label(m.name)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
        </EditorField>
      </div>
      <TermChecks name="occasions" legend={t("recipeForm.occasions")} terms={options.occasions} />
      <MarkdownField name="summary" label={t("recipeForm.summary")} max={SUMMARY_MAX} />
      <Collapsible open={open} onOpenChange={setMoreOpen} className="flex flex-col gap-6">
        <CollapsibleTrigger asChild>
          <Button type="button" variant="outline" className="self-start text-base">
            {t("recipeForm.more")}
            <ChevronDownIcon aria-hidden className={open ? "rotate-180" : undefined} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-6">
          <div className="grid gap-6 sm:grid-cols-2">
            {(["prep_minutes", "cook_minutes"] as const).map((name) => (
              <EditorField
                key={name}
                id={`recipe-${name}`}
                label={t(`recipeForm.${name}`)}
                error={errors[name]?.message}
              >
                {(a11y) => (
                  <Input
                    {...a11y}
                    {...minutesField(name)}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="h-11 w-32 bg-background text-lg md:text-lg"
                  />
                )}
              </EditorField>
            ))}
          </div>
          <TermChecks name="dish_types" legend={t("recipeForm.dishTypes")} terms={options.dishTypes} />
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
