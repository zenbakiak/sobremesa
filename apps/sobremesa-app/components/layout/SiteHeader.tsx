import Link from "next/link";
import { t } from "@/lib/i18n";
import { AccountMenu } from "./AccountMenu";
import { RecetarioIcon } from "./RecetarioIcon";
import { SiteMenu } from "./SiteMenu";

// Figma 247:92274. The section links show from `lg`, where the menu hides (at `md` they don't fit beside the logo);
// below, only the logo, search, the book, the account and the menu remain, and the menu lists the rest.
// `search` is the magnifier with its panel (features/busqueda), passed in by the layout so layout pieces don't
// import a feature (ADR-0008).
export function SiteHeader({ search }: { search: React.ReactNode }) {
  return (
    <header className="bg-cabecera">
      <div className="mx-auto flex w-full max-w-contenido items-center justify-between px-5 py-6 md:px-20 md:py-8">
        <Link href="/" className="font-logo text-5xl leading-none md:text-logo">
          {t("site.name")}
        </Link>
        <nav aria-label={t("nav.label")} className="flex items-center gap-5 lg:gap-9">
          <Link href="/recetas" className="hidden text-2xl font-medium italic hover:underline lg:inline">
            {t("nav.ourRecipes")}
          </Link>
          <Link href="/memorias" className="hidden text-2xl font-medium italic hover:underline lg:inline">
            {t("nav.memories")}
          </Link>
          <Link
            href="/nuestra-historia"
            className="hidden text-2xl font-medium italic hover:underline lg:inline"
          >
            {t("nav.about")}
          </Link>
          {search}
          {/* Without a session, /plataforma sends to /entrar and back. */}
          <Link
            href="/plataforma/recetas/new"
            aria-label={t("nav.write")}
            className="hidden rounded-sm md:inline"
          >
            <RecetarioIcon className="h-9.5 w-11.75" />
          </Link>
          <AccountMenu />
          <SiteMenu />
        </nav>
      </div>
    </header>
  );
}
