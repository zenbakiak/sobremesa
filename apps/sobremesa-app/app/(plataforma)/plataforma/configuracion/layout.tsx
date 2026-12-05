import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// The index of the site's admin pages (PRD-24): moderators (editors) and admins. Each section's own layout keeps its
// rule, and the server is what denies (the API rules of each collection).
export const metadata: Metadata = { title: t("config.title") };

export default function ConfigLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="configure" fallback={<NotAdmin body={t("config.notAuthorizedBody")} />}>
      {children}
    </RequireRole>
  );
}
