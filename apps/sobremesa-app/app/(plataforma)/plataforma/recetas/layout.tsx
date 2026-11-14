import { ReaderNotice } from "@/features/plataforma/components/ReaderNotice";
import { RequireRole } from "@/features/plataforma/components/RequireRole";

// Mis recetas and the stepper: only for those who can write recipes; a reader gets a notice.
export default function PlatformRecipesLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow="write" fallback={<ReaderNotice />}>
      {children}
    </RequireRole>
  );
}
