"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { HeroSlide } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { fileUrl } from "@/lib/pb";
import posthog from "posthog-js";
import { slideErrors } from "../errors";
import { SLIDES_KEY, saveSlide } from "../queries";
import { type SlideValues, slideSchema, slideValues } from "../schema";
import { BackgroundField } from "./BackgroundField";
import { PresetSelect } from "./PresetSelect";
import { StaleSlide } from "./StaleSlide";

type Name = keyof SlideValues;

/** Creates a slide, or edits `slide`. When the slide changes elsewhere (another admin, another tab) the form takes
 *  the new version if it has no changes, and otherwise offers to reload instead of overwriting them. */
export function SlideForm({ slide: initial, nextOrder }: { slide?: HeroSlide; nextOrder?: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [slide, setSlide] = useState(initial);
  const [stale, setStale] = useState(false);
  const form = useForm<SlideValues>({
    resolver: zodResolver(slideSchema(!!initial)),
    defaultValues: slideValues(initial, nextOrder),
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const id = initial?.id;

  useLive(id ? [{ collection: "hero_slides", topic: id }] : [], (e) => {
    const fresh = e.record as unknown as HeroSlide;
    if (e.action !== "delete" && fresh.updated === slide?.updated) return;
    if (e.action === "delete" || isDirty) return setStale(true);
    setSlide(fresh);
    form.reset(slideValues(fresh));
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveSlide(values, id);
    } catch (err) {
      const { fields, form: message } = slideErrors(err);
      for (const [name, msg] of Object.entries(fields)) form.setError(name as Name, { message: msg });
      if (message) form.setError("root", { message });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: SLIDES_KEY });
    posthog.capture("hero_slide_saved", { action: id ? "updated" : "created", active: values.active });
    toast.success(t("heroSlides.saved"));
    router.push("/plataforma/portada");
  });

  const a11y = (name: Name, hint = false) => ({
    id: `slide-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby":
      [hint && `slide-${name}-hint`, errors[name] && `slide-${name}-error`].filter(Boolean).join(" ") ||
      undefined,
  });
  const error = (name: Name) =>
    errors[name] && <FieldError id={`slide-${name}-error`}>{errors[name]?.message}</FieldError>;

  return (
    <form noValidate onSubmit={onSubmit} className="flex w-full max-w-2xl flex-col gap-6">
      {stale && <StaleSlide />}
      <BackgroundField
        stored={slide?.background_image ? fileUrl(slide, slide.background_image, "400x0") : undefined}
        error={errors.background_image?.message}
        onPick={(file) =>
          form.setValue("background_image", file, { shouldDirty: true, shouldValidate: true })
        }
        onProblem={(message) => form.setError("background_image", { type: "file", message })}
      />
      <Field>
        <FieldLabel htmlFor="slide-content" className="text-base">
          {t("heroSlides.content")}
        </FieldLabel>
        <Textarea
          {...form.register("content")}
          {...a11y("content", true)}
          className="min-h-40 font-mono text-base"
        />
        <FieldDescription id="slide-content-hint">{t("heroSlides.contentHint")}</FieldDescription>
        {error("content")}
      </Field>
      <Controller
        control={form.control}
        name="preset"
        render={({ field }) => (
          <PresetSelect value={field.value} onChange={field.onChange} error={errors.preset?.message} />
        )}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="slide-duration" className="text-base">
            {t("heroSlides.duration")}
          </FieldLabel>
          <Input
            type="number"
            inputMode="numeric"
            min={1000}
            step={500}
            {...form.register("duration", { valueAsNumber: true })}
            {...a11y("duration", true)}
            className="h-11 text-base"
          />
          <FieldDescription id="slide-duration-hint">{t("heroSlides.durationHint")}</FieldDescription>
          {error("duration")}
        </Field>
        <Field>
          <FieldLabel htmlFor="slide-order" className="text-base">
            {t("heroSlides.order")}
          </FieldLabel>
          <Input
            type="number"
            inputMode="numeric"
            step={1}
            {...form.register("order", { valueAsNumber: true })}
            {...a11y("order", true)}
            className="h-11 text-base"
          />
          <FieldDescription id="slide-order-hint">{t("heroSlides.orderHint")}</FieldDescription>
          {error("order")}
        </Field>
      </div>
      <Controller
        control={form.control}
        name="active"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Switch id="slide-active" checked={field.value} onCheckedChange={field.onChange} />
            <FieldLabel htmlFor="slide-active" className="text-base">
              {t("heroSlides.active")}
            </FieldLabel>
          </Field>
        )}
      />
      {errors.root?.message && (
        <p role="alert" className="text-base font-medium">
          {errors.root.message}
        </p>
      )}
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        disabled={isSubmitting}
        className="self-start text-base"
      >
        {isSubmitting ? t("form.saving") : t(id ? "form.save" : "heroSlides.create")}
      </Button>
    </form>
  );
}
