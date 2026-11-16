import type { Metadata } from "next";
import { t } from "./i18n";

// Next replaces a parent's openGraph/twitter objects instead of merging them, so pages that set their
// own (url, type…) must spread these to keep the site name and locale. There is no default share image (apps/web's
// /og route has not been ported): pages without one of their own may use siteImage.
export const siteOpenGraph = {
  type: "website",
  siteName: t("site.name"),
  locale: "es_MX",
  title: `${t("site.name")} · ${t("site.tagline")}`,
  description: t("site.description"),
} satisfies Metadata["openGraph"];

export const siteTwitter = { card: "summary" } satisfies Metadata["twitter"];

/** The home's hero photo: the share image of pages without one of their own (home, /grafo). */
export const siteImage = { url: "/inicio-hero.webp", width: 1600, height: 1067, alt: t("home.title") };
