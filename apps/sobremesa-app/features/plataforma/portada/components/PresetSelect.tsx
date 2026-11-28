"use client";

import type { HeroPreset } from "@sobremesa/shared";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { t } from "@/lib/i18n";
import { HERO_PRESETS } from "../schema";

/** The transition a slide enters with, from the ones the home knows (features/inicio/slides.ts). */
export function PresetSelect({
  value,
  onChange,
  error,
}: {
  value: HeroPreset;
  onChange: (preset: HeroPreset) => void;
  error?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="slide-preset" className="text-base">
        {t("heroSlides.preset")}
      </FieldLabel>
      <Select value={value} onValueChange={(v) => onChange(v as HeroPreset)}>
        <SelectTrigger
          id="slide-preset"
          aria-invalid={!!error}
          aria-describedby={error ? "slide-preset-error" : undefined}
          className="h-11 w-full text-base sm:w-72"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {HERO_PRESETS.map((preset) => (
            <SelectItem key={preset} value={preset} className="text-base">
              {t(`heroSlides.preset.${preset}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <FieldError id="slide-preset-error">{error}</FieldError>}
    </Field>
  );
}
