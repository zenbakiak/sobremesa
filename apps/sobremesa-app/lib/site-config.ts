// Site URLs and navigation shared by the header menu, the footer and the metadata routes.

/** Public URL of this app, used for canonical links, robots and the sitemap. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");

/** apps/web, which still hosts the recipe editor ("Mi cocina") until this app replaces it (ADR-0008). */
export const WEB_URL = (process.env.NEXT_PUBLIC_WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

/** A link whose `label` is a key of messages/es.json. */
export type NavLink = { href: string; label: string };

export const menuLinks: NavLink[] = [
  { href: "/memorias", label: "nav.memories" },
  { href: "/recetas", label: "nav.recipes" },
  { href: "/nuestra-historia", label: "nav.ourStory" },
  { href: "/nuestras-recetas", label: "nav.ourRecipes" },
  { href: "/blog", label: "nav.blog" },
  { href: "/preguntas-frecuentes", label: "nav.faq" },
  { href: "/contacto", label: "nav.contact" },
];

/** Pages of the account menu (Figma 357:3947); "Mis eventos" and "Calendario" are out of scope (PRD-00). */
export const accountLinks = {
  profile: { href: "/cuenta/perfil", label: "account.profile" },
  settings: { href: "/cuenta/configuracion", label: "account.settings" },
} satisfies Record<string, NavLink>;

export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "footer.aboutUs",
    links: [
      { href: "/nuestra-historia", label: "nav.ourStory" },
      { href: "/nuestras-recetas", label: "nav.ourRecipes" },
      { href: "/blog", label: "nav.blog" },
    ],
  },
  {
    title: "footer.support",
    links: [
      { href: "/preguntas-frecuentes", label: "nav.faq" },
      { href: "/contacto", label: "nav.contact" },
    ],
  },
];
