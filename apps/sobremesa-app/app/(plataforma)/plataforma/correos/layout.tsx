import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// The mail layout and previews (PRD-20): admins only. The server is what denies (the API rules of `mail_settings` and
// the /api/sobremesa/mail routes).
export const metadata: Metadata = { title: t("mailAdmin.title") };

export default function MailAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="admin" fallback={<NotAdmin body={t("mailAdmin.notAuthorizedBody")} />}>
      {children}
    </RequireRole>
  );
}
