import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// The admin tables of recipes and people (PRD-25): admins only. The server is what denies (its admin routes give 403).
export const metadata: Metadata = { title: t("config.title") };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="admin" fallback={<NotAdmin body={t("admin.notAuthorizedBody")} />}>
      {children}
    </RequireRole>
  );
}
