import { t } from "@/lib/i18n";
import { Cenefa } from "./Cenefa";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** Skip link, header, cenefa, main and footer shared by the public and the account pages. `search` is the header's
 *  magnifier (see SiteHeader). */
export function SiteShell({ search, children }: { search: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-50 bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        {t("layout.skip")}
      </a>
      <SiteHeader search={search} />
      <Cenefa />
      <main id="contenido" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
