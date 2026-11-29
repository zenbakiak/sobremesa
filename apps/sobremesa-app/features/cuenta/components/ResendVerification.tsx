"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { requestVerification } from "../queries";
import { serverErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";

/** "Reenviar correo": mails the verification link to `email` again (the server sends one a minute at most and
 *  answers the same either way). */
export function ResendVerification({ email }: { email: string }) {
  const resend = useMutation({ mutationFn: () => requestVerification(email) });
  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={resend.isPending}
        onClick={() => resend.mutate()}
        className="text-base"
      >
        {resend.isPending ? t("verify.resending") : t("verify.resend")}
      </Button>
      <FormMessage
        error={resend.isError ? serverErrors(resend.error).form : undefined}
        success={resend.isSuccess ? t("verify.resent") : undefined}
      />
    </div>
  );
}
