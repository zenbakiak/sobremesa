"use client";

import { Controller, useFormContext } from "react-hook-form";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import type { RecipeValues } from "../schemas";
import { EditorField } from "./EditorField";

/** Servings: a whole number with − / + buttons (never below 1 with the buttons). */
export function ServingsField() {
  const form = useFormContext<RecipeValues>();
  return (
    <Controller
      control={form.control}
      name="servings"
      render={({ field, fieldState }) => {
        const n = Number.isFinite(field.value) ? field.value : 0;
        return (
          <EditorField
            id="recipe-servings"
            label={t("recipeForm.servings")}
            error={fieldState.error?.message}
          >
            {(a11y) => (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t("recipeForm.servingsLess")}
                  aria-controls="recipe-servings"
                  disabled={n <= 1}
                  onClick={() => field.onChange(Math.max(1, n - 1))}
                >
                  <MinusIcon aria-hidden />
                </Button>
                <Input
                  {...a11y}
                  ref={field.ref}
                  name={field.name}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={Number.isFinite(field.value) ? field.value : ""}
                  onBlur={field.onBlur}
                  onChange={(e) => field.onChange(e.target.value === "" ? NaN : e.target.valueAsNumber)}
                  className="h-11 w-24 bg-background text-center text-lg md:text-lg"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t("recipeForm.servingsMore")}
                  aria-controls="recipe-servings"
                  onClick={() => field.onChange(n + 1)}
                >
                  <PlusIcon aria-hidden />
                </Button>
              </div>
            )}
          </EditorField>
        );
      }}
    />
  );
}
