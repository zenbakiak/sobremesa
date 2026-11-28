// Metadata of a public profile (PRD-17): its name, its bio cut short and its photo for shared links. Every page of a
// section points to the section's first page as canonical (/mis-recetas too, to /perfil/<id>). Pure; tested in
// meta.test.ts.

import type { Metadata } from "next";
import type { PublicProfile } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { truncate } from "@/lib/seo";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import { sectionHref, type ProfileSection } from "./params";

/** The person's name, or a neutral one when they have none. */
export const profileName = (p: Pick<PublicProfile, "name">) => p.name.trim() || t("perfil.noName");

export function profileMetadata(p: PublicProfile, section: ProfileSection, page: number): Metadata {
  const name = profileName(p);
  const base = section === "recipes" ? name : t(`perfil.title.${section}`, { name });
  const title = page > 1 ? t("perfil.titlePage", { title: base, page }) : base;
  const description = truncate(p.bio.replace(/\s+/g, " ").trim(), 160) || t("perfil.description", { name });
  const url = sectionHref(p.id, section);
  const images = p.avatar
    ? [
        {
          url: fileUrl({ collectionId: "_pb_users_auth_", id: p.id }, p.avatar),
          alt: t("profile.avatarAlt", { name }),
        },
      ]
    : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...siteOpenGraph, type: "profile", url, title, description, images },
    twitter: { ...siteTwitter, title, description, images },
  };
}

export const profileNotFoundMetadata: Metadata = { title: t("perfil.notFound"), robots: { index: false } };
