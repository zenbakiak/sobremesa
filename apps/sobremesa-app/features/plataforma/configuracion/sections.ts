import {
  BookOpenIcon,
  CircleQuestionMarkIcon,
  MailIcon,
  PresentationIcon,
  ScaleIcon,
  TagIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/roles";

/** A card of the Configuración index (PRD-24): the section's page, the permission that opens it (the same as its
 *  layout's RequireRole) and the keys of its name and one-line description in messages/es.json. */
export type ConfigSection = {
  href: string;
  allow: Permission;
  title: string;
  description: string;
  Icon: LucideIcon;
};

/** In the order of the index: moderators get the first two, admins all seven. */
export const configSections: ConfigSection[] = [
  {
    href: "/plataforma/portada",
    allow: "configure",
    title: "heroSlides.title",
    description: "config.heroSlides",
    Icon: PresentationIcon,
  },
  {
    href: "/plataforma/preguntas",
    allow: "configure",
    title: "faqAdmin.title",
    description: "config.faqs",
    Icon: CircleQuestionMarkIcon,
  },
  {
    href: "/plataforma/legales",
    allow: "admin",
    title: "legalAdmin.title",
    description: "config.legal",
    Icon: ScaleIcon,
  },
  {
    href: "/plataforma/taxonomia",
    allow: "admin",
    title: "taxonomyAdmin.title",
    description: "config.taxonomy",
    Icon: TagIcon,
  },
  {
    href: "/plataforma/correos",
    allow: "admin",
    title: "mailAdmin.title",
    description: "config.mail",
    Icon: MailIcon,
  },
  {
    href: "/plataforma/administracion/recetas",
    allow: "admin",
    title: "admin.recipes.title",
    description: "config.adminRecipes",
    Icon: BookOpenIcon,
  },
  {
    href: "/plataforma/administracion/usuarios",
    allow: "admin",
    title: "admin.users.title",
    description: "config.adminUsers",
    Icon: UsersIcon,
  },
];
