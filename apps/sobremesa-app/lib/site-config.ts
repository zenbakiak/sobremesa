// Site URLs and navigation shared by the header menu, the footer and the metadata routes.

/** Public URL of this app, used for canonical links, robots and the sitemap. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");

/** The contact, at the foot of the FAQ (PRD-16). Links go straight there: /contacto redirects there too
 *  (next.config.ts), but a client-side navigation through a redirect drops the `#contacto`. */
export const CONTACT_HREF = "/preguntas-frecuentes#contacto";

/** The Laboratorio Social LabNL, credited at the foot of every page. */
export const LABNL_HREF = "https://www.labnuevoleon.mx/";

/** A person's public profile (PRD-17): where every author's name leads. */
export const profileHref = (id: string) => `/perfil/${encodeURIComponent(id)}`;

/** A link whose `label` is a key of messages/es.json. */
export type NavLink = { href: string; label: string };

export const menuLinks: NavLink[] = [
  { href: "/memorias", label: "nav.memories" },
  { href: "/nosotrxs", label: "nav.about" },
  { href: "/recetas", label: "nav.ourRecipes" },
  { href: "/blog", label: "nav.blog" },
  { href: "/preguntas-frecuentes", label: "nav.faq" },
  { href: CONTACT_HREF, label: "nav.contact" },
];

/** Pages of the account menu (PRD-24, after Figma 357:3947, PRD-07 and PRD-11); "Mis eventos" and "Calendario" are
 *  out of scope (PRD-00). `moderation` and `configuration` (the index of the site's admin pages) are only for editors
 *  and admins (lib/roles.ts). The account settings (/cuenta/configuracion) are reached from Mi perfil. */
export const accountLinks = {
  profile: { href: "/cuenta/perfil", label: "account.profile" },
  recipes: { href: "/plataforma/recetas", label: "account.recipes" },
  memories: { href: "/plataforma/memorias", label: "account.memories" },
  saved: { href: "/plataforma/guardados", label: "account.saved" },
  moderation: { href: "/plataforma/moderacion", label: "account.moderation" },
  configuration: { href: "/plataforma/configuracion", label: "account.configuration" },
} satisfies Record<string, NavLink>;

/** The legal pages (issue #91), at the end of the footer's «Sobre nosotrxs» column and in the sitemap: each lives
 *  at /<slug> (server/migrations/9k_legal_pages.go). */
export const legalLinks: NavLink[] = [
  { href: "/aviso-de-privacidad", label: "footer.privacy" },
  { href: "/terminos-y-condiciones", label: "footer.terms" },
];

export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "footer.aboutUs",
    links: [
      { href: "/nosotrxs", label: "nav.about" },
      { href: "/recetas", label: "nav.ourRecipes" },
      { href: "/blog", label: "nav.blog" },
      ...legalLinks,
    ],
  },
  {
    title: "footer.support",
    links: [
      { href: "/preguntas-frecuentes", label: "nav.faq" },
      { href: CONTACT_HREF, label: "nav.contact" },
    ],
  },
];
