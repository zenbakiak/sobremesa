"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { noSessionRedirect } from "../next";

/** Account pages need a session: without one, off to /entrar, which brings the person back here afterwards (or home,
 *  when the session ends while the page is open).
 *  This only hides the page; the API rules are what keep other people's data out. */
export function RequireSession({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const hadSession = useRef(false);
  useEffect(() => {
    if (session) hadSession.current = true;
    else if (session === null) router.replace(noSessionRedirect(hadSession.current, pathname));
  }, [session, pathname, router]);

  if (!session)
    return (
      <p role="status" className="mx-auto w-full max-w-contenido px-5 pt-12 pb-20 text-lg md:px-15">
        {t("account.loading")}
      </p>
    );
  return children;
}
