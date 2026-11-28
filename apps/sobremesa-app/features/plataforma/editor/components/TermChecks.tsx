"use client";

import { Controller, useFormContext } from "react-hook-form";
import type { Term } from "@sobremesa/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { label as termName } from "@/lib/i18n";

/** Several terms of one taxonomy (occasions, dish types) as checkboxes in the recipe stepper, under a question in serif
 *  (PRD-15); nothing when the taxonomy has none. */
export function TermChecks({
  name,
  legend,
  terms,
}: {
  name: "occasions" | "dish_types";
  legend: string;
  terms: Term[];
}) {
  const form = useFormContext<Record<typeof name, string[]>>();
  if (!terms.length) return null;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-4 font-serif text-2xl leading-tight text-cafe md:text-3xl">{legend}</legend>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {terms.map((term) => {
              const id = `recipe-${name}-${term.id}`;
              const checked = field.value.includes(term.id);
              return (
                <div key={term.id} className="flex items-center gap-3">
                  <Checkbox
                    id={id}
                    checked={checked}
                    onCheckedChange={(on) =>
                      field.onChange(
                        on ? [...field.value, term.id] : field.value.filter((v) => v !== term.id),
                      )
                    }
                    className="size-5 bg-background"
                  />
                  <Label htmlFor={id} className="font-cuenta text-base font-normal">
                    {termName(term.name)}
                  </Label>
                </div>
              );
            })}
          </div>
        )}
      />
    </fieldset>
  );
}
