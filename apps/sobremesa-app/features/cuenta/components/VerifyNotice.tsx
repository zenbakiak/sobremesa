"use client";

import { useQuery } from "@tanstack/react-query";
import { MailWarningIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { accountQuery } from "../queries";
import { ResendVerification } from "./ResendVerification";

/** Above the account and platform pages while the email is unconfirmed (PRD-20): the server refuses new recipes and
 *  memories until then, so it says why and offers the mail again. It reads the account's own record, since the copy
 *  in the auth store is from sign-in time. */
export function VerifyNotice() {
  const session = useSession();
  const id = session?.id ?? "";
  const account = useQuery({ ...accountQuery(id), enabled: !!id });
  if (!session || account.data?.verified !== false) return null;
  return (
    <div className="mx-auto w-full max-w-contenido px-5 pt-8 md:px-15">
      <Alert role="region" aria-labelledby="verificar-correo" className="text-base">
        <MailWarningIcon aria-hidden />
        <AlertTitle id="verificar-correo" className="line-clamp-none">
          {t("verify.title")}
        </AlertTitle>
        <AlertDescription className="gap-3 text-base">
          <p>{t("verify.notice", { email: account.data.email })}</p>
          <ResendVerification email={account.data.email} />
        </AlertDescription>
      </Alert>
    </div>
  );
}
