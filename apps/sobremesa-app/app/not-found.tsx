import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { NotFound } from "@/features/errores/components/NotFound";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("notFound.metaTitle"), robots: { index: false } };

// Unmatched URLs land here, under the root layout only: hence the site's shell. notFound() inside a route group renders
// in that group's layout, which already has the shell: see (publico)/not-found.tsx and (pegar)/not-found.tsx.
export default function NotFoundPage() {
  return (
    <SiteShell search={<SearchPanel />}>
      <NotFound />
    </SiteShell>
  );
}
