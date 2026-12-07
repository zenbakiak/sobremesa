// Recipe record <-> stepper values, and the changed fields -> the body of an update. Tested in values.test.ts.

import type { Recipe, Term } from "@sobremesa/shared";
import type { TaxonomyData } from "@/lib/taxonomy";
import { type CatalogItem, fromIngredientLines, toIngredientLines } from "./ingredients";
import type { RecipeField, RecipeValues } from "./schemas";

/** The terms the stepper offers: states (regions without parent), their municipalities, occasions and dish types. */
export type TermOptions = {
  states: Term[];
  municipalities: (stateId: string) => Term[];
  occasions: Term[];
  dishTypes: Term[];
};

export function termOptions({ taxonomies, terms }: TaxonomyData): TermOptions {
  const of = (key: string) => {
    const tax = taxonomies.find((x) => x.key === key);
    return tax ? terms.filter((term) => term.taxonomy === tax.id && term.active) : [];
  };
  const regions = of("region");
  return {
    states: regions.filter((r) => !r.parent),
    municipalities: (stateId) => (stateId ? regions.filter((r) => r.parent === stateId) : []),
    occasions: of("occasion"),
    dishTypes: of("dish_type"),
  };
}

export const EMPTY_VALUES: RecipeValues = {
  title: "",
  slug: "",
  servings: 1,
  region: "",
  municipality: "",
  occasions: [],
  summary: "",
  prep_minutes: "",
  cook_minutes: "",
  dish_types: [],
  ingredients_text: "",
  instructions: "",
  cover: "",
  shared_by: "",
  own_recipe: false,
  sharer_story: "",
  memory: "",
  manuscript_photo: "",
  family_photo: "",
  wizard_step: 1,
};

const minutes = (n: number) => (n > 0 ? String(n) : "");
/** Imported texts may end their lines with \r\n or \r. */
const lf = (text: string) => text.replace(/\r\n?/g, "\n");

/** The stepper's values for a stored recipe. */
export function valuesFrom(recipe: Recipe, options: TermOptions): RecipeValues {
  const has = (list: Term[]) => recipe.terms.filter((id) => list.some((term) => term.id === id));
  const region = has(options.states)[0] ?? "";
  return {
    title: recipe.title,
    slug: recipe.slug ?? "",
    servings: recipe.servings || 1,
    region,
    municipality: has(options.municipalities(region))[0] ?? "",
    occasions: has(options.occasions),
    summary: recipe.summary ?? "",
    prep_minutes: minutes(recipe.prep_minutes),
    cook_minutes: minutes(recipe.cook_minutes),
    dish_types: has(options.dishTypes),
    // A recipe stored before ingredients_text existed has its ingredients only as lines.
    ingredients_text: lf(recipe.ingredients_text || fromIngredientLines(recipe.ingredient_lines)),
    instructions: lf(recipe.instructions ?? ""),
    cover: recipe.cover ?? "",
    shared_by: recipe.shared_by ?? "",
    own_recipe: !!recipe.own_recipe,
    sharer_story: recipe.sharer_story ?? "",
    memory: recipe.memory ?? "",
    manuscript_photo: recipe.manuscript_photo ?? "",
    family_photo: recipe.family_photo ?? "",
    wizard_step: Math.min(Math.max(recipe.wizard_step || 1, 1), 3),
  };
}

/** What the server holds of the stepper's `values`, where they differ from what the form shows: a new recipe has
 *  nothing (0 servings, no step), a stored one may have 0 servings or no step though the form shows 1. A draft may
 *  also have no ingredients_text (shown from its lines) and \r\n in its texts: they are saved as shown. Not another
 *  status: it can't be edited, and moving it saves pending changes first (the server would refuse them). */
export function storedValues(recipe: Recipe | null, values: RecipeValues): RecipeValues {
  const texts = recipe?.status === "draft" && {
    ingredients_text: recipe.ingredients_text ?? "",
    instructions: recipe.instructions ?? "",
  };
  return { ...values, servings: recipe?.servings ?? 0, wizard_step: recipe?.wizard_step ?? 0, ...texts };
}

/** Terms of the recipe the stepper doesn't show (another taxonomy, an inactive term): kept on every save. */
export function otherTerms(recipe: Recipe, values: RecipeValues) {
  const shown = new Set([values.region, values.municipality, ...values.occasions, ...values.dish_types]);
  return recipe.terms.filter((id) => !shown.has(id));
}

const TERM_FIELDS: RecipeField[] = ["region", "municipality", "occasions", "dish_types"];

/** Whether two values of a field are the same (lists by their items, files by identity). */
export function same(a: unknown, b: unknown) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i]);
  return a === b;
}

type Context = { catalog: () => Promise<CatalogItem[]>; otherTerms: string[] };

/** The body of the update for the `changed` fields: terms are joined back into `terms`, the ingredients also go as
 *  `ingredient_lines`, minutes as numbers and a removed photo as null. */
export async function patchFor(changed: RecipeField[], values: RecipeValues, ctx: Context) {
  const body: Record<string, unknown> = {};
  for (const field of changed) {
    if (TERM_FIELDS.includes(field)) {
      body.terms = [
        values.region,
        values.municipality,
        ...values.occasions,
        ...values.dish_types,
        ...ctx.otherTerms,
      ].filter(Boolean);
    } else if (field === "prep_minutes" || field === "cook_minutes") {
      body[field] = Number(values[field] || 0);
    } else if (field === "ingredients_text") {
      body.ingredients_text = values.ingredients_text;
      body.ingredient_lines = toIngredientLines(values.ingredients_text, await ctx.catalog());
    } else {
      const value = values[field];
      body[field] = isPhoto(field) && value === "" ? null : value;
    }
  }
  return body;
}

const PHOTOS: RecipeField[] = ["cover", "manuscript_photo", "family_photo"];
const isPhoto = (field: RecipeField) => PHOTOS.includes(field);
