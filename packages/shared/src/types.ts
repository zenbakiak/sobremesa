// Shapes of the PocketBase collections (server/migrations/collections.json).
// Keep in sync by hand; regenerate with `npx pocketbase-typegen` if they drift often.

export type Role = "reader" | "author" | "editor" | "admin";
export type RecipeStatus = "draft" | "in_review" | "published" | "archived";
export type Difficulty = "easy" | "intermediate" | "advanced";
export type NoteKind = "story" | "poem" | "memory";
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
  /** Display colour, "#rrggbb" ("" or absent = none). */
  color?: string;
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
  // Author platform (PRD-07, migration 6_recipe_platform).
  ingredients_text: string;
  shared_by: string;
  own_recipe: boolean;
  sharer_story: string;
  memory: string;
  manuscript_photo: string;
  family_photo: string;
  wizard_step: number; // 0–3
  created: string;
  updated: string;
  expand?: { terms?: Term[]; author?: User; ingredients?: Ingredient[] };
}

/** One item of notes.embeds; the server builds `src` (the iframe URL) from the pasted `url`. */
export interface Embed {
  url: string;
  provider: "youtube" | "vimeo" | "instagram" | "tiktok" | "facebook" | "spotify" | "soundcloud" | "x";
  src: string;
}

/** A standalone article (memory, poem, story), optionally about one recipe. Same workflow as recipes. */
export interface Note extends Base {
  recipe: string;
  author: string;
  kind: NoteKind | "";
  title: string;
  slug: string;
  summary: string;
  body: string; // markdown
  cover: string;
  embeds: Embed[] | null;
  terms: string[];
  tags: string[] | null;
  status: RecipeStatus;
  review_note: string;
  published_at: string;
  sort: number;
  created: string;
  updated: string;
  expand?: { author?: User; recipe?: Recipe; terms?: Term[] };
}

/** A photo, audio, video or PDF of a note, with its own title, description and tags. */
export interface Media extends Base {
  note: string;
  file: string;
  title: string;
  description: string;
  tags: string[] | null;
  sort: number;
  created: string;
  updated: string;
}

/** GET /api/sobremesa/stats: public totals per target, plus whether the caller gave a heart. */
export interface Stats {
  impressions: number;
  views: number;
  likes: number;
  liked: boolean;
}

/** GET /api/sobremesa/stats/daily, per target (author, editors and admins only). */
export interface DailyStats {
  total: Omit<Stats, "liked">;
  days: (Omit<Stats, "liked"> & { day: string })[];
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
