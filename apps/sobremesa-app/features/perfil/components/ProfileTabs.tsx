import Link from "next/link";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PROFILE_SECTIONS, sectionHref, type ProfileSection } from "../params";

/** Mis recetas | Memorias | Favoritos: links (each section has its URL), the current one marked with `aria-current`
 *  and underlined, as in the captures. */
export function ProfileTabs({ id, active }: { id: string; active: ProfileSection }) {
  return (
    <nav aria-label={t("perfil.sections")}>
      <ul className="grid grid-cols-3">
        {PROFILE_SECTIONS.map(({ section }) => (
          <li key={section}>
            <Link
              href={sectionHref(id, section)}
              aria-current={section === active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center border-b-2 px-1 py-3 text-center font-titulo text-lg tracking-wide text-tinta md:text-2xl",
                section === active ? "border-tinta" : "border-transparent hover:border-border",
              )}
            >
              {t(`perfil.section.${section}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
