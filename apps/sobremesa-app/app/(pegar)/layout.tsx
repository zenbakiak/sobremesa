import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { Toaster } from "@/components/ui/sonner";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";
import { RequireSession } from "@/features/cuenta/components/RequireSession";
import { VerifyNotice } from "@/features/cuenta/components/VerifyNotice";

// "Pegar un recuerdo" (PRD-11): private like (plataforma), but open to every signed-in person, readers included
// (decision 9), so it lives outside that group's role check.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PasteLayout({ children }: { children: React.ReactNode }) {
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
