import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// The legal pages (issue #91): admins only. The server is what denies (the API rules of `legal_pages`).
export const metadata: Metadata = { title: t("legalAdmin.title") };

export default function LegalAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="admin" fallback={<NotAdmin body={t("legalAdmin.notAuthorizedBody")} />}>
      {children}
    </RequireRole>
  );
}
