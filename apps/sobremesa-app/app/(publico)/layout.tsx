import { Cenefa } from "@/components/layout/Cenefa";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";
import { t } from "@/lib/i18n";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-50 bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        {t("layout.skip")}
      </a>
      <SiteHeader search={<SearchPanel />} />
      <Cenefa />
      <main id="contenido" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
