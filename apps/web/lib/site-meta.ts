import type { Metadata } from "next";
import { t } from "./i18n";

// Next replaces a parent's openGraph/twitter objects instead of merging them, so pages that set their
// own (url, type…) must spread these to keep the site name, locale and default share image.
export const siteImage = { url: "/og", width: 1200, height: 630, alt: t("site.tagline") };

export const siteOpenGraph = {
  type: "website",
  siteName: t("site.name"),
  locale: "es_MX",
  title: `${t("site.name")} · ${t("site.tagline")}`,
  description: t("site.description"),
  images: [siteImage],
} satisfies Metadata["openGraph"];

export const siteTwitter = { card: "summary_large_image", images: [siteImage] } satisfies Metadata["twitter"];
