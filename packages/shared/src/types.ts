// Shapes of the PocketBase collections (server/migrations/collections.json).
// Keep in sync by hand; regenerate with `npx pocketbase-typegen` if they drift often.

export type Role = "reader" | "author" | "editor" | "admin";
export type RecipeStatus = "draft" | "in_review" | "published" | "archived";
export type Difficulty = "easy" | "intermediate" | "advanced";
/** `story` only in older notes; the album form offers the rest (PRD-11). */
export type NoteKind = "story" | "memory" | "poem" | "quote" | "photo_set" | "illustration_set" | "video" | "audio";
/** Transition into a hero slide (PRD-14). */
export type HeroPreset =
  | "fade"
  | "slide-left"
  | "slide-right"
  | "slide-up"
  | "slide-down"
  | "zoom"
  | "zoom-out"
  | "ken-burns"
  | "blur"
  | "wipe"
  | "circle"
  | "flip"
  | "rise";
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
  /** role and locale only reach the person themself and admins: the server leaves them out for anyone else (PRD-17). */
  role?: Role;
  locale?: string;
  /** Whether the public profile lists the recipes the person hearted (default true, PRD-17). */
  show_favorites: boolean;
  /** Hearts digest and weekly follow-up mails (default true, PRD-20); like role, only for the person and admins. */
  email_notifications?: boolean;
  /** Email confirmed: needed to create recipes and notes (PRD-20). */
  verified?: boolean;
  /** A cancelled account (PRD-20): name "Invitadx", no profile; don't link to /perfil/<id>. */
  deleted: boolean;
}

/** The mail layouts an admin picks from (mail_settings.template, PRD-20). */
export type MailTemplate = "cenefa" | "mosaico" | "carta";

/** The mails the server renders (GET /api/sobremesa/mail/preview/{template}/{mail}). */
export type MailKey =
  | "verify"
  | "welcome"
  | "likes"
  | "follow_up"
  | "reset_password"
  | "delete_account"
  | "auth_alert";

/** mail_settings: one record, admins only. */
export interface MailSettings extends Base {
  template: MailTemplate;
}

/** GET /api/sobremesa/mail/preview/{template}/{mail}?format=json */
export interface MailPreview {
  subject: string;
  html: string;
  text: string;
}

/** GET /api/sobremesa/profiles/{id}. `avatar` is the file name in `users` (as in User); `likes` = hearts received. */
export interface PublicProfile {
  id: string;
  name: string;
  avatar: string;
  bio: string;
  recipes: number; // published
  likes: number;
  show_favorites: boolean;
}

/** GET /api/sobremesa/profiles/{id}/favorites: 24 per page; `private` (and no items) when hidden from the caller. */
export interface FavoritesPage {
  items: Recipe[]; // expand: author, terms
  page: number;
  totalPages: number;
  totalItems: number;
  private?: true;
}

export interface Taxonomy extends Base {
  key: string;
  name: I18nText;
  description: string;
  multiple: boolean;
  sort: number;
  /** Hidden from the public web (filters, cards); it still classifies recipes and feeds search. false = visible. */
  hidden: boolean;
}

export interface Term extends Base {
  taxonomy: string;
  key: string;
  name: I18nText;
  parent: string;
  /** Free metadata; `synonyms: string[]` are extra words search reads as this value ("frío" → winter). */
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

/** A memory pasted into a recipe's album (PRD-11); older notes may have no recipe. Same workflow as recipes. */
export interface Note extends Base {
  recipe: string;
  author: string;
  kind: NoteKind | "";
  title: string;
  slug: string;
  summary: string;
  body: string; // markdown; up to 10 000 characters when it changes
  attribution: string; // who a poem or quote is from
  signature: string; // shown instead of the author's name when set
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

/**
 * A photo, audio, video or PDF of a note, with its own title, description and tags; or one of the (up to 3) extra
 * photos of a recipe's story (PRD-18). Exactly one of `note` / `recipe` is set; the other comes as "".
 */
export interface Media extends Base {
  note: string; // "" for a recipe's photo
  recipe: string; // "" for a note's file
  file: string;
  title: string; // the caption
  description: string;
  alt: string;
  tags: string[] | null;
  sort: number;
  created: string;
  updated: string;
}

/** Something a user saved; target as in stats ("recipes/<id>", "notes/<id>", "media/<id>"). */
export interface Bookmark extends Base {
  user: string;
  target: string;
  created: string;
}

/** A home hero slide (PRD-14). Admins write them; anyone reads the active ones. */
export interface HeroSlide extends Base {
  background_image: string; // thumb "400x0"
  content: string; // markdown, up to 5000 characters
  preset: HeroPreset; // "fade" when sent empty
  duration: number; // ms on screen, integer ≥ 1000; 5000 when sent empty or 0
  order: number; // ascending
  active: boolean; // true when not sent on create
  author: string; // set by the server: whoever created it
  created: string;
  updated: string;
}

/** A section of the FAQ page (PRD-16). Anyone reads them; admins write them. */
export interface FaqCategory extends Base {
  name: string; // up to 80 characters
  nav_label: string; // short label for the side menu, up to 40; "" = use name
  slug: string; // anchor #<slug>, unique; generated from name when sent empty
  order: number; // ascending
  author: string; // set by the server: whoever created it
  created: string;
  updated: string;
}

/** A frequently asked question (PRD-16). Admins write them; anyone reads the active ones. */
export interface Faq extends Base {
  question: string; // up to 200 characters
  answer: string; // markdown, up to 5000 characters
  category: string; // FaqCategory id
  order: number; // ascending within its category
  active: boolean; // true when not sent on create
  author: string; // set by the server: whoever created it
  created: string;
  updated: string;
  expand?: { category?: FaqCategory };
}

/** A legal page (issue #91), shown at /<slug>. Anyone reads them; admins write them. */
export interface LegalPage extends Base {
  slug: string; // unique, [a-z0-9-]; "aviso-de-privacidad", "terminos-y-condiciones"
  title: string; // up to 120 characters
  body: string; // markdown, up to 100000 characters
  author: string; // set by the server: whoever created it ("" for the seeded ones)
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

/** A media item as GET /api/sobremesa/memories returns it; `url` is relative to the server base. */
export interface MemoryMedia {
  id: string;
  file: string;
  url: string;
  title: string; // the caption
  alt: string;
  description: string;
  sort: number;
}

/** A published note in GET /api/sobremesa/memories. `signature`: the note's, or the author's public name. */
export interface MemoryItem {
  id: string;
  slug: string;
  kind: NoteKind | "";
  title: string;
  body: string;
  attribution: string;
  signature: string;
  author: string; // users id of who uploaded it, for the profile link (even when the signature names someone else); "" for a cancelled account
  published_at: string;
  embeds: Embed[];
  recipe: { id: string; slug: string; title: string };
  media: MemoryMedia[]; // by sort
  stats: { likes: number; views: number };
  liked?: boolean; // with a session or X-Visitor
  saved?: boolean; // with a session
}

/** GET /api/sobremesa/memories; `summary` only with `recipe`; `page`, `totalPages`, `totalItems` only with `page`. */
export interface MemoriesPage {
  items: MemoryItem[];
  next: string | null; // pass as `before` for the next page
  summary?: { memories: number; people: number };
  page?: number;
  totalPages?: number;
  totalItems?: number;
}

/** GET /api/sobremesa/likes/mine: the signed-in user's hearts, newest first, 25 per page. */
export interface MyLikesPage {
  items: { target: string; id: string; day: string }[];
  page: number;
  totalPages: number;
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
