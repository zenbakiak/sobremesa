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

/** Pages of the account menu (Figma 357:3947, PRD-07 and PRD-11); "Mis eventos" and "Calendario" are out of scope
 *  (PRD-00). `moderation` is only for editors and admins, `heroSlides` (the home's hero, PRD-14), `faqs` (PRD-16),
 *  `legal` (the legal pages, issue #91), `taxonomy` (what the filters and chips show) and `mail` (PRD-20) for
 *  admins (lib/roles.ts). */
export const accountLinks = {
  recipes: { href: "/plataforma/recetas", label: "account.recipes" },
  memories: { href: "/plataforma/memorias", label: "account.memories" },
  saved: { href: "/plataforma/guardados", label: "account.saved" },
  moderation: { href: "/plataforma/moderacion", label: "account.moderation" },
  heroSlides: { href: "/plataforma/portada", label: "account.heroSlides" },
  faqs: { href: "/plataforma/preguntas", label: "account.faqs" },
  legal: { href: "/plataforma/legales", label: "account.legal" },
  taxonomy: { href: "/plataforma/taxonomia", label: "account.taxonomy" },
  mail: { href: "/plataforma/correos", label: "account.mail" },
  profile: { href: "/cuenta/perfil", label: "account.profile" },
  settings: { href: "/cuenta/configuracion", label: "account.settings" },
} satisfies Record<string, NavLink>;

export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "footer.aboutUs",
    links: [
      { href: "/nosotrxs", label: "nav.about" },
      { href: "/nuestras-recetas", label: "nav.ourRecipes" },
      { href: "/blog", label: "nav.blog" },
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

/** The legal pages (issue #91), in the footer's bottom strip: each lives at /<slug> (server/migrations/9k_legal_pages.go). */
export const legalLinks: NavLink[] = [
  { href: "/aviso-de-privacidad", label: "footer.privacy" },
  { href: "/terminos-y-condiciones", label: "footer.terms" },
];
