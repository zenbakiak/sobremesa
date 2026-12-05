import type { Metadata } from "next";
import { t } from "./i18n";

// Next replaces a parent's openGraph/twitter objects instead of merging them, so pages that set their
// own (url, type…) must spread these to keep the site name and locale. There is no default share image: pages without
// one of their own may use siteImage.
export const siteOpenGraph = {
  type: "website",
  siteName: t("site.name"),
  locale: "es_MX",
  title: `${t("site.name")} · ${t("site.tagline")}`,
  description: t("site.description"),
} satisfies Metadata["openGraph"];

export const siteTwitter = { card: "summary" } satisfies Metadata["twitter"];

/** The site's share image (app/compartir.png, lib/share-image): logo and tagline over the home's hero photo, for pages
 *  without one of their own (home, /grafo, FAQ, legal pages). A PNG of 1200×630: link previews skip WebP and 3:2. */
export const siteImage = {
  url: "/compartir.png",
  type: "image/png",
  width: 1200,
  height: 630,
  alt: `${t("site.name")} · ${t("site.tagline")}`,
};

/** fb:app_id, from NEXT_PUBLIC_FACEBOOK_APP_ID (the Meta app of the Facebook sign-in); without it, no tag. */
export function siteFacebook(): Metadata["facebook"] {
  const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID?.trim();
  return appId ? { appId } : undefined;
}
