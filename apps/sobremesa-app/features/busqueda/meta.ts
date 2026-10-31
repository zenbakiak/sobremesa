// Metadata of /buscar. Pure; tested in meta.test.ts.

import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import { hasSearch, searchHref, type SearchState } from "./params";

/** The bare page is indexed; any search (text, filters, page) is not, but still shares well. */
export function searchMetadata(s: SearchState): Metadata {
  const title = s.q ? t("search.titleQuery", { q: s.q }) : t("search.title");
  const url = searchHref(s);
  return {
    title,
    description: t("search.description"),
    alternates: { canonical: url },
    robots: hasSearch(s) ? { index: false } : undefined,
    openGraph: { ...siteOpenGraph, url, title, description: t("search.description") },
    twitter: siteTwitter,
  };
}
