// Shapes of the PocketBase collections (server/migrations/collections.json).
// Keep in sync by hand; regenerate with `npx pocketbase-typegen` if they drift often.

export type Role = "reader" | "author" | "editor" | "admin";
export type RecipeStatus = "draft" | "in_review" | "published" | "archived";
export type Difficulty = "easy" | "intermediate" | "advanced";
export type NoteKind = "story" | "poem" | "memory" | "photo" | "audio" | "video";
export type I18nText = { es: string; en?: string; [locale: string]: string | undefined };

interface Base {
  id: string;
  collectionId: string;
  collectionName: string;
}

export interface User extends Base {
  email?: string;
  name: string;
  avatar: string;
  bio: string;
  role: Role;
  locale: string;
}

export interface Taxonomy extends Base {
  key: string;
  name: I18nText;
  description: string;
  multiple: boolean;
  sort: number;
}

export interface Term extends Base {
  taxonomy: string;
  key: string;
  name: I18nText;
  parent: string;
  meta: Record<string, unknown> | null;
  sort: number;
  active: boolean;
  expand?: { taxonomy?: Taxonomy };
}

/** Nutrition fields, in display order (server/nutrition Fields). Grams, except kcal and sodium (mg). */
export const NUTRIENTS = ["kcal", "protein", "carbs", "sugars", "fat", "sat_fat", "fiber", "sodium_mg"] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type NutrientValues = Partial<Record<Nutrient, number | null>>;

export interface Ingredient extends Base {
  key: string;
  name: I18nText;
  category: string;
  aliases: string[] | null;
  /** Per 100 g. */
  nutrients: NutrientValues | null;
  /** Grams per household unit: { taza: 125, pieza: 110, ml: 1.03 }. */
  units: Record<string, number> | null;
  nutrition_source: string;
  updated: string;
}

/** recipes.nutrition, computed by the server from the ingredient lines (or entered by hand). */
export interface NutritionFacts {
  per_serving: NutrientValues;
  per_100g: NutrientValues;
  total_g: number;
  servings: number;
  counted: number;
  quantified: number;
  missing: string[];
}

/** One line of recipes.ingredient_lines. `ingredient` links to the canonical ingredient. */
export interface IngredientLine {
  group?: string;
  quantity?: number;
  unit?: string;
  ingredient?: string;
  text: string;
  note?: string;
}

export interface Recipe extends Base {
  title: string;
  slug: string;
  summary: string;
  story: string;
  instructions: string; // markdown
  ingredient_lines: IngredientLine[] | null;
  ingredients: string[];
  terms: string[];
  tags: string[] | null;
  difficulty: Difficulty | "";
  prep_minutes: number;
  cook_minutes: number;
  servings: number;
  yield: string;
  source: string;
  cover: string;
  gallery: string[];
  status: RecipeStatus;
  review_note: string;
  author: string;
  variant_of: string;
  published_at: string;
  nutrition: NutritionFacts | null;
  nutrition_manual: boolean;
  created: string;
  updated: string;
  expand?: { terms?: Term[]; author?: User; ingredients?: Ingredient[] };
}

export interface Note extends Base {
  recipe: string;
  author: string;
  kind: NoteKind;
  title: string;
  body: string; // markdown
  media: string[];
  video_url: string;
  sort: number;
  created: string;
}

export interface Import extends Base {
  user: string;
  file: string;
  status: "pending" | "processing" | "done" | "failed";
  recipe: string;
  used_llm: boolean;
  error: string;
}

export interface SearchPage {
  page: number;
  perPage: number;
  hasMore: boolean;
  items: Recipe[];
}
