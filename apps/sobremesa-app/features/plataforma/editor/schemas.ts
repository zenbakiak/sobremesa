// Rules of the recipe stepper (PRD-07 §3), one zod schema per step, with the server's limits (6_recipe_platform.go
// and recipeMissing in server/recipes.go) so people see a problem before sending; the server still decides.
// Tested in schemas.test.ts.

import { z } from "zod";
import { t } from "@/lib/i18n";

export const TITLE_MAX = 140;
export const SUMMARY_MAX = 600;
export const INGREDIENTS_MAX = 20000;
export const INSTRUCTIONS_MAX = 50000;
export const SHARED_BY_MAX = 80;
export const STORY_MIN = 100;
export const STORY_MAX = 1000;
export const MINUTES_MAX = 10000;

/** A photo of the form: a new file to upload, the name of the stored one, or "" for none. */
export type Photo = File | string;

/** Everything the stepper edits. Terms are split by taxonomy; `wizard_step` (1–3) is the open step, saved like a field.
 *  `slug` is only shown (and changed) in an admin's drawer (PRD-25). */
export type RecipeValues = {
  title: string;
  slug: string;
  servings: number;
  region: string;
  municipality: string;
  occasions: string[];
  summary: string;
  prep_minutes: string;
  cook_minutes: string;
  dish_types: string[];
  ingredients_text: string;
  instructions: string;
  cover: Photo;
  shared_by: string;
  own_recipe: boolean;
  sharer_story: string;
  memory: string;
  manuscript_photo: Photo;
  family_photo: Photo;
  wizard_step: number;
};
export type RecipeField = keyof RecipeValues;

const tooLong = (n: number) => t("form.tooLong", { n });
const text = (max: number) => z.string().max(max, tooLong(max));
const required = (max: number) => text(max).refine((s) => s.trim() !== "", t("form.required"));
/** Counted like the server: characters (not UTF-16 units) once trimmed. */
const story = text(STORY_MAX).refine(
  (s) => {
    const n = [...s.trim()].length;
    return n >= STORY_MIN && n <= STORY_MAX;
  },
  t("recipeForm.storyLength", { min: STORY_MIN, max: STORY_MAX }),
);
const minutes = z
  .string()
  .refine((s) => /^\d*$/.test(s) && Number(s) <= MINUTES_MAX, t("recipeForm.minutesInvalid"));
const photo = z.union([z.instanceof(File), z.string()]);
const ids = z.array(z.string());

const title = required(TITLE_MAX);
const servings = z
  .number({ error: t("recipeForm.servingsMin") })
  .int(t("recipeForm.servingsMin"))
  .min(1, t("recipeForm.servingsMin"));

export const dishStep = z.object({
  title,
  servings,
  region: z.string().min(1, t("recipeForm.regionRequired")),
  municipality: z.string(),
  occasions: ids,
  summary: text(SUMMARY_MAX),
  prep_minutes: minutes,
  cook_minutes: minutes,
  dish_types: ids,
});

export const preparationStep = z.object({
  ingredients_text: required(INGREDIENTS_MAX),
  instructions: required(INSTRUCTIONS_MAX),
  cover: photo.refine((p) => p !== "", t("recipeForm.coverRequired")),
});

export const storyStep = z
  .object({
    shared_by: text(SHARED_BY_MAX),
    own_recipe: z.boolean(),
    sharer_story: story,
    memory: story,
    manuscript_photo: photo,
    family_photo: photo,
  })
  .refine((v) => v.own_recipe || v.shared_by.trim() !== "", {
    path: ["shared_by"],
    message: t("recipeForm.sharedByRequired"),
    // Also when another field of the step fails, so every error shows at once.
    when: (p) => !p.issues.some((i) => i.path?.[0] === "shared_by" || i.path?.[0] === "own_recipe"),
  });

export const STEP_SCHEMAS = [dishStep, preparationStep, storyStep] as const;

/** A recipe's address: lowercase letters and digits in words joined by single hyphens (the server decides if it is
 *  free). */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slug = z.string().refine((s) => SLUG_PATTERN.test(s), t("recipeForm.slugInvalid"));

/** The form of an admin's drawer (PRD-25): every step at once, plus the slug. A recipe that has one can't be left
 *  without it; one that has none yet (a draft never sent) may stay so. */
export const adminSchema = (hasSlug: boolean) =>
  dishStep
    .and(preparationStep)
    .and(storyStep)
    .and(z.object({ slug: hasSlug ? slug : slug.or(z.literal("")) }));

/** The fields of each step, in order: the first step with an error is where "Enviar a revisión" takes the person. */
export const STEP_FIELDS: RecipeField[][] = [
  Object.keys(dishStep.shape) as RecipeField[],
  Object.keys(preparationStep.shape) as RecipeField[],
  ["shared_by", "own_recipe", "sharer_story", "memory", "manuscript_photo", "family_photo"],
];

/** The fields of an admin's drawer in the order they show: the slug after the title. */
export const ADMIN_FIELDS: RecipeField[] = [
  "title",
  "slug",
  ...STEP_FIELDS.flat().filter((f) => f !== "title"),
];

/** Index of the step a field belongs to (-1 for none). */
export const stepOf = (field: string) =>
  STEP_FIELDS.findIndex((fields) => fields.includes(field as RecipeField));

/** The first step whose rules `values` break, or -1 when the recipe is ready for review. */
export function firstInvalidStep(values: RecipeValues) {
  return STEP_SCHEMAS.findIndex((schema) => !schema.safeParse(values).success);
}

/** What a draft may hold, field by field: the limits the server applies to every save, not the rules for review
 *  (half a story is saved; a title over the limit is not). The title is the one rule both share. */
const DRAFT: Partial<Record<RecipeField, z.ZodType>> = {
  title,
  slug,
  servings: z.number().int().min(0),
  summary: text(SUMMARY_MAX),
  prep_minutes: minutes,
  cook_minutes: minutes,
  ingredients_text: text(INGREDIENTS_MAX),
  instructions: text(INSTRUCTIONS_MAX),
  shared_by: text(SHARED_BY_MAX),
  sharer_story: text(STORY_MAX),
  memory: text(STORY_MAX),
};

/** Whether `value` of `field` can be saved to the draft as it is. */
export const savable = (field: RecipeField, value: unknown) => DRAFT[field]?.safeParse(value).success ?? true;
