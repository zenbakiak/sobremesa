import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";
import { RequireSession } from "@/features/cuenta/components/RequireSession";
import { VerifyNotice } from "@/features/cuenta/components/VerifyNotice";

// Private pages: never indexed. The session check runs in the browser (RequireSession), where the session lives.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell search={<SearchPanel />}>
      <RequireSession>
        <VerifyNotice />
        {children}
      </RequireSession>
    </SiteShell>
  );
}
