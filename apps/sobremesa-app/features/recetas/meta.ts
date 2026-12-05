// Metadata of the recipe pages: shared links (Open Graph, Twitter) and JSON-LD. Pure; tested in meta.test.ts.

import type { Metadata } from "next";
import { label, t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { recipeDescription, recipeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site-config";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import { visibleTerms } from "@/lib/taxonomy";
import { recipesHref, type ListParams } from "./filters";
import type { RecipeDetail } from "./queries";

export const recipePath = (r: { slug: string }) => `/recetas/${r.slug}`;

/** The cover's 1200×800 thumbnail (one of the sizes the server keeps), or none. */
function coverImage(r: RecipeDetail) {
  return r.cover
    ? {
        url: fileUrl(r, r.cover, "1200x800"),
        width: 1200,
        height: 800,
        alt: t("card.photoAlt", { title: r.title }),
      }
    : undefined;
}

export function recipeMetadata(r: RecipeDetail): Metadata {
  const description = recipeDescription(r);
  const image = coverImage(r);
  const images = image ? [image] : undefined;
  return {
    title: r.title,
    description,
    alternates: { canonical: recipePath(r) },
    openGraph: {
      ...siteOpenGraph,
      type: "article",
      url: recipePath(r),
      title: r.title,
      description,
      images,
      publishedTime: r.published_at || undefined,
      modifiedTime: r.updated || undefined,
      authors: r.expand?.author?.name ? [r.expand.author.name] : undefined,
      tags: [...visibleTerms(r.expand?.terms).map((term) => label(term.name)), ...(r.tags ?? [])],
    },
    twitter: {
      ...siteTwitter,
      card: image ? "summary_large_image" : "summary",
      title: r.title,
      description,
      images,
    },
  };
}

/** schema.org Recipe with absolute URLs and the taxonomy of each term (category, cuisine, region). */
export function recipeLd(r: RecipeDetail) {
  return recipeJsonLd(r, {
    url: `${SITE_URL}${recipePath(r)}`,
    image: coverImage(r)?.url,
    terms: visibleTerms(r.expand?.terms),
    taxonomyOf: (term) => term.expand?.taxonomy?.key ?? "",
  });
}

/** /recetas: one canonical URL per filter and page. */
export function recipesMetadata(params: ListParams): Metadata {
  const url = recipesHref(params);
  const title = params.page > 1 ? t("recipes.titlePage", { page: params.page }) : t("recipes.title");
  return {
    title,
    description: t("recipes.description"),
    alternates: { canonical: url },
    openGraph: { ...siteOpenGraph, url, title, description: t("recipes.description") },
    twitter: siteTwitter,
  };
}

export const recipeNotFoundMetadata: Metadata = { title: t("recipe.notFound"), robots: { index: false } };
