import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { Toaster } from "@/components/ui/sonner";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";
import { RequireSession } from "@/features/cuenta/components/RequireSession";
import { VerifyNotice } from "@/features/cuenta/components/VerifyNotice";

// The author platform (PRD-07): private like (cuenta). Mis memorias and Guardados are for every signed-in person,
// readers included (PRD-11, decision 9); the recipe pages nest <RequireRole allow="write"> and moderation
// <RequireRole allow="moderate">.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell search={<SearchPanel />}>
      <RequireSession>
        <VerifyNotice />
        {children}
      </RequireSession>
      <Toaster />
    </SiteShell>
  );
}
