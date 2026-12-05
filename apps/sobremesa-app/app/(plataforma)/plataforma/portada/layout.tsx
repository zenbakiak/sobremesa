import type { Metadata } from "next";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { NotAdmin } from "@/features/plataforma/portada/components/NotAdmin";
import { t } from "@/lib/i18n";

// The home's hero slides (PRD-14): moderators (editors) and admins, from the Configuración index (PRD-24). The
// server is what denies (the API rules of `hero_slides`).
export const metadata: Metadata = { title: t("heroSlides.title") };

export default function HeroSlidesLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="configure" fallback={<NotAdmin />}>
      {children}
    </RequireRole>
  );
}
