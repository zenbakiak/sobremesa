import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { Toaster } from "@/components/ui/sonner";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";
import { RequireSession } from "@/features/cuenta/components/RequireSession";
import { ReaderNotice } from "@/features/plataforma/components/ReaderNotice";
import { RequireRole } from "@/features/plataforma/components/RequireRole";

// The author platform (PRD-07): private like (cuenta), and only for those who can write; a reader gets a notice.
// Editor-only pages nest their own <RequireRole allow="moderate">.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell search={<SearchPanel />}>
      <RequireSession>
        <RequireRole allow="write" fallback={<ReaderNotice />}>
          {children}
        </RequireRole>
      </RequireSession>
      <Toaster />
    </SiteShell>
  );
}
