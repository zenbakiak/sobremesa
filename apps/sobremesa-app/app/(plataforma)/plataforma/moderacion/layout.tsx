import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAuthorized } from "@/features/plataforma/moderacion/components/NotAuthorized";
import { t } from "@/lib/i18n";

// Moderation (PRD-07 §7): editors and admins only. The server is what denies (an author would only get their own
// records in review, never someone else's).
export const metadata: Metadata = { title: t("moderation.title") };

export default function ModerationLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="moderate" fallback={<NotAuthorized />}>
      {children}
    </RequireRole>
  );
}
