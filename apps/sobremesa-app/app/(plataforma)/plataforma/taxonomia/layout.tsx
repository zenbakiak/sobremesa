import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// Which taxonomies and values the public site shows: admins only. The server is what denies (the API rules of
// `taxonomies` and `terms`).
export const metadata: Metadata = { title: t("taxonomyAdmin.title") };

export default function TaxonomyAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="admin" fallback={<NotAdmin body={t("taxonomyAdmin.notAuthorizedBody")} />}>
      {children}
    </RequireRole>
  );
}
