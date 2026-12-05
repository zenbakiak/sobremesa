// What a legal page (issue #91) shows besides its Markdown: its date and the metadata of shared links. Pure; tested
// in legal.test.ts.

import type { Metadata } from "next";
import type { LegalPage } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { plainText, truncate } from "@/lib/seo";
import { siteImage, siteOpenGraph, siteTwitter } from "@/lib/site-meta";

// In Monterrey's time, so the server and the browser print the same day.
const day = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "America/Monterrey" });

/** "28 de noviembre de 2026", or "" for a missing or unreadable date. PocketBase writes "2026-11-28 10:00:00.000Z"
 *  (a space, not a T). */
export function legalDate(updated: string) {
  const date = new Date(updated.replace(" ", "T"));
  if (!updated || Number.isNaN(date.getTime())) return "";
  return day.format(date);
}

/** /<slug>: its title, the start of its text as the description and the site's image; a missing page is not indexed. */
export function legalMetadata(page: LegalPage | null): Metadata {
  if (!page) return { title: t("notFound.metaTitle"), robots: { index: false } };
  const url = `/${page.slug}`;
  const title = page.title;
  const description = truncate(plainText(page.body), 160) || t("site.description");
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...siteOpenGraph, url, title, description, images: [siteImage] },
    twitter: { ...siteTwitter, card: "summary_large_image", title, description, images: [siteImage] },
  };
}
