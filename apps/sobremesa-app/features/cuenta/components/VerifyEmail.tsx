"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { confirmVerification } from "../queries";
import { FormMessage } from "./FormMessage";
import { ResendVerification } from "./ResendVerification";

/** /verificar?token=…: confirms the email of the link once (a query, so a second render doesn't send the token
 *  again), then leads to the account, or to /entrar without a session. A refused link offers another mail to whoever
 *  is signed in. */
export function VerifyEmail({ token }: { token: string }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const confirm = useQuery({
    queryKey: ["verify-email", token],
    queryFn: () => confirmVerification(token),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
  });
  // The account's own record says whether it is verified (VerifyNotice): read it again.
  useEffect(() => {
    if (confirm.isSuccess) void queryClient.invalidateQueries({ queryKey: ["users"] });
  }, [confirm.isSuccess, queryClient]);

  if (token && confirm.isPending)
    return (
      <p role="status" className="text-lg">
        {t("verify.checking")}
      </p>
    );
  if (token && confirm.isSuccess)
    return (
      <div className="flex flex-col items-start gap-6">
        <FormMessage success={t("verify.done")} />
        <Button asChild variant="secondary" size="lg" className="text-base">
          {session ? (
            <Link href="/cuenta/perfil">{t("verify.toAccount")}</Link>
          ) : (
            <Link href="/entrar">{t("verify.toSignIn")}</Link>
          )}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-6">
      <FormMessage error={t("verify.invalid")} />
      {session ? (
        <ResendVerification email={session.email} />
      ) : (
        <Button asChild variant="secondary" size="lg" className="text-base">
          <Link href="/entrar">{t("verify.toSignIn")}</Link>
        </Button>
      )}
    </div>
  );
}
