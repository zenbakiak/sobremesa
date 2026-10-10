// Metadata for shared links (Open Graph, Twitter) and search engines (schema.org JSON-LD).
// Pure functions: tested in seo.test.ts.

import type { Recipe, Term } from "@sobremesa/shared";

/** Public URL of the web app, used for canonical links and absolute og: URLs. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Plain text from markdown, collapsed to one line. */
export function plainText(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")          // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")       // links → text
    .replace(/^\s{0,3}(#+|>|[-*+]|\d+[.)])\s+/gm, "") // headings, quotes, list markers
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuts at a word boundary and adds "…" when longer than `max`. */
export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "") + "…";
}

/** Share description: summary, else the story, else a generic line. ≤ 160 characters. */
export function recipeDescription(r: Pick<Recipe, "title" | "summary" | "story">): string {
  const text = plainText(r.summary || r.story || "");
  return truncate(text || `Receta de ${r.title} en Sobremesa, recetario de la cocina regiomontana.`, 160);
}

/** Minutes → ISO 8601 duration ("PT1H30M"), as schema.org expects. */
export function isoDuration(minutes: number): string | undefined {
  if (!minutes || minutes <= 0) return undefined;
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}`;
}

/** Numbered/bulleted markdown steps → one string per step. */
export function steps(instructions: string): string[] {
  return instructions.split("\n").map((l) => plainText(l)).filter(Boolean);
}

const NUTRITION_LD: Record<string, [string, string]> = {
  kcal: ["calories", "kcal"], protein: ["proteinContent", "g"], carbs: ["carbohydrateContent", "g"],
  sugars: ["sugarContent", "g"], fat: ["fatContent", "g"], sat_fat: ["saturatedFatContent", "g"],
  fiber: ["fiberContent", "g"], sodium_mg: ["sodiumContent", "mg"],
};

/** schema.org Recipe (Google rich results). `terms` = the recipe's expanded classifications. */
export function recipeJsonLd(r: Recipe, opts: { url: string; image?: string; terms?: Term[]; taxonomyOf?: (t: Term) => string }) {
  const terms = opts.terms ?? [];
  const names = (tax: string) => terms.filter((t) => opts.taxonomyOf?.(t) === tax).map((t) => t.name.es);
  const n = r.nutrition?.per_serving ?? {};
  const nutrition = Object.entries(NUTRITION_LD)
    .filter(([k]) => n[k as keyof typeof n] != null)
    .map(([k, [prop, unit]]) => [prop, `${n[k as keyof typeof n]} ${unit}`]);
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: r.title,
    description: recipeDescription(r),
    url: opts.url,
    image: opts.image ? [opts.image] : undefined,
    author: r.expand?.author?.name ? { "@type": "Person", name: r.expand.author.name } : undefined,
    datePublished: r.published_at ? r.published_at.slice(0, 10) : undefined,
    prepTime: isoDuration(r.prep_minutes),
    cookTime: isoDuration(r.cook_minutes),
    totalTime: isoDuration((r.prep_minutes || 0) + (r.cook_minutes || 0)),
    recipeYield: r.yield || (r.servings ? `${r.servings} porciones` : undefined),
    recipeCategory: names("dish_type").join(", ") || undefined,
    recipeCuisine: [...names("cuisine"), ...names("region")].join(", ") || undefined,
    keywords: [...terms.map((t) => t.name.es), ...(r.tags ?? [])].join(", ") || undefined,
    recipeIngredient: (r.ingredient_lines ?? []).map((l) => l.text),
    recipeInstructions: steps(r.instructions).map((text) => ({ "@type": "HowToStep", text })),
    nutrition: nutrition.length && r.servings ? { "@type": "NutritionInformation", servingSize: "1 porción", ...Object.fromEntries(nutrition) } : undefined,
    inLanguage: "es-MX",
  };
  return JSON.parse(JSON.stringify(ld)); // drop undefined fields
}

/** Serializes JSON-LD for a <script> tag: "<" escaped so content can't close the tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
