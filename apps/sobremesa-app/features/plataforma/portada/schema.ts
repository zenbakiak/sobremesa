// The form of a home hero slide (PRD-14). Its rules mirror `hero_slides` (server/migrations/9d_hero_slides.go) so the
// admin sees the problem before sending; the server still decides. Tested in schema.test.ts.

import { z } from "zod";
import type { HeroPreset, HeroSlide } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@/lib/images";

export const HERO_PRESETS = [
  "fade",
  "slide-left",
  "slide-right",
  "slide-up",
  "slide-down",
  "zoom",
  "zoom-out",
  "ken-burns",
  "blur",
  "wipe",
  "circle",
  "flip",
  "rise",
] as const satisfies readonly HeroPreset[];
export const CONTENT_MAX = 5000;
export const DURATION_MIN = 1000;
export const DURATION_DEFAULT = 5000;

const whole = (min?: number) => {
  const n = z.number(t("heroSlides.number")).int(t("heroSlides.number"));
  return min === undefined ? n : n.min(min, t("heroSlides.durationMin", { n: min }));
};

/** `hasImage`: the slide already has a background stored, so picking a new one is optional. */
export const slideSchema = (hasImage: boolean) =>
  z
    .object({
      content: z.string().max(CONTENT_MAX, t("form.tooLong", { n: CONTENT_MAX })),
      preset: z.enum(HERO_PRESETS),
      duration: whole(DURATION_MIN),
      order: whole(),
      active: z.boolean(),
      // Made smaller when it is picked (BackgroundField): this checks the prepared file.
      background_image: z
        .instanceof(File)
        .refine((f) => IMAGE_TYPES.includes(f.type), t("images.type"))
        .refine((f) => f.size <= IMAGE_MAX_BYTES, t("heroSlides.imageTooBig"))
        .optional(),
    })
    .refine((v) => hasImage || v.background_image, {
      message: t("heroSlides.imageRequired"),
      path: ["background_image"],
    });

export type SlideValues = z.infer<ReturnType<typeof slideSchema>>;

/** The form's values for `slide`, or for a new one (after the last `order` there is). */
export function slideValues(slide: HeroSlide | undefined, nextOrder = 0): SlideValues {
  if (!slide)
    return { content: "", preset: "fade", duration: DURATION_DEFAULT, order: nextOrder, active: true };
  const preset = (HERO_PRESETS as readonly string[]).includes(slide.preset) ? slide.preset : "fade";
  return {
    content: slide.content,
    preset,
    duration: slide.duration,
    order: slide.order,
    active: slide.active,
  };
}

/** The request body: every field, and the background only when a new one was picked. `author` is never sent: the
 *  server sets it. */
export function slideFormData(values: SlideValues) {
  const body = new FormData();
  body.set("content", values.content);
  body.set("preset", values.preset);
  body.set("duration", String(values.duration));
  body.set("order", String(values.order));
  body.set("active", String(values.active));
  if (values.background_image) body.set("background_image", values.background_image);
  return body;
}
