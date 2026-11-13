import { SiteShell } from "@/components/layout/SiteShell";
import { SearchPanel } from "@/features/busqueda/components/SearchPanel";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell search={<SearchPanel />}>{children}</SiteShell>;
}
