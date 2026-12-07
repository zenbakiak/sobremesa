"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { label, t } from "@/lib/i18n";
import { SUMMARY_MAX, type RecipeValues } from "../schemas";
import type { TermOptions } from "../values";
import { EditorField, QUESTION_CONTROL } from "./EditorField";
import { MarkdownField } from "./MarkdownField";
import { ServingsField } from "./ServingsField";
import { SlugField } from "./SlugField";
import { TermChecks } from "./TermChecks";

/** A state or municipality select in the form's look: a pill as wide as its text, with the chevron (in a row of its
 *  own: Field stretches its direct children). */
const SELECT = "h-12 rounded-full bg-transparent pl-4 font-cuenta text-lg";

/** Step 1, all at sight in the order of PRD-15: name, servings, state, municipality, summary, occasions, times and
 *  dish type. With `slug` (an admin's drawer, PRD-25) the recipe's address goes after its name. */
export function StepDish({ options, slug = false }: { options: TermOptions; slug?: boolean }) {
  const form = useFormContext<RecipeValues>();
  const { errors } = form.formState;
  const region = useWatch({ control: form.control, name: "region" });
  const municipalities = options.municipalities(region);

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
        {(a11y) => (
          <Input
            {...a11y}
            {...titleField}
            placeholder={t("recipeForm.placeholder")}
            className={`h-14 ${QUESTION_CONTROL}`}
          />
        )}
      </EditorField>
      {slug && <SlugField />}
      <ServingsField />
      <EditorField id="recipe-region" label={t("recipeForm.region")} error={errors.region?.message}>
        {(a11y) => (
          <div className="flex">
            <NativeSelect {...a11y} {...regionField} className={SELECT}>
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
          <div className="flex">
            <NativeSelect
              {...a11y}
              {...form.register("municipality")}
              disabled={!municipalities.length}
              className={SELECT}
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
      <MarkdownField
        name="summary"
        label={t("recipeForm.summary")}
        max={SUMMARY_MAX}
        placeholder={t("recipeForm.placeholder")}
      />
      <TermChecks name="occasions" legend={t("recipeForm.occasions")} terms={options.occasions} />
      <div className="grid gap-8 sm:grid-cols-2">
        {(["prep_minutes", "cook_minutes"] as const).map((name) => (
          <EditorField
            key={name}
            id={`recipe-${name}`}
            label={t(`recipeForm.${name}`)}
            error={errors[name]?.message}
          >
            {(a11y) => (
              <div className="flex">
                <Input
                  {...a11y}
                  {...minutesField(name)}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className={`h-12 w-32 ${QUESTION_CONTROL}`}
                />
              </div>
            )}
          </EditorField>
        ))}
      </div>
      <TermChecks name="dish_types" legend={t("recipeForm.dishTypes")} terms={options.dishTypes} />
    </>
  );
}
