// A public profile in its URL (PRD-17): `/perfil/<id>` (Mis recetas), `/perfil/<id>/memorias`,
// `/perfil/<id>/favoritos`, each with `?page=N` as /recetas. Pure; tested in params.test.ts.

import { profileHref } from "@/lib/site-config";

export type ProfileSection = "recipes" | "memories" | "favorites";

/** The tabs in their order, with the path each adds to the profile. */
export const PROFILE_SECTIONS: { section: ProfileSection; path: string }[] = [
  { section: "recipes", path: "" },
  { section: "memories", path: "/memorias" },
  { section: "favorites", path: "/favoritos" },
];

/** Recipes and favorites by 24 (the server's page of favorites), memories by 20. */
export const PER_PAGE: Record<ProfileSection, number> = { recipes: 24, memories: 20, favorites: 24 };

type SearchParams = Record<string, string | string[] | undefined>;

/** `?page=`: a positive integer, else 1. */
export function parsePage(sp: SearchParams): number {
  const raw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = /^\d+$/.test(raw ?? "") ? Number(raw) : 1;
  return page >= 1 ? page : 1;
}

/** The address of a section's page; page 1 goes without the parameter, so each page has one URL. */
export function sectionHref(id: string, section: ProfileSection, page = 1): string {
  const path = PROFILE_SECTIONS.find((s) => s.section === section)?.path ?? "";
  return `${profileHref(id)}${path}${page > 1 ? `?page=${page}` : ""}`;
}

/** Up to two letters for the photo's placeholder: the first of the first and of the last word ("Mariana Ortega" →
 *  "MO", "Mariana" → "M"); "" without a name (the placeholder shows an icon, never the email). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const letter = (word: string) => Array.from(word)[0].toLocaleUpperCase("es");
  return words.length === 1 ? letter(words[0]) : letter(words[0]) + letter(words[words.length - 1]);
}
