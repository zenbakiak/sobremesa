import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// The frequently asked questions (PRD-16): moderators (editors) and admins, from the Configuración index (PRD-24).
// The server is what denies (the API rules of `faqs` and `faq_categories`).
export const metadata: Metadata = { title: t("faqAdmin.title") };

export default function FaqAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="configure" fallback={<NotAdmin body={t("faqAdmin.notAuthorizedBody")} />}>
      {children}
    </RequireRole>
  );
}
