"use client";

import { useMutation } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import type { MailKey, MailTemplate } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { sendTestMail } from "../queries";

/** The server explains in Spanish why it could not send (docs/api.md); without its answer, the generic message. */
const failure = (err: unknown) =>
  err instanceof ClientResponseError && err.status >= 400 && err.response?.message
    ? String(err.response.message)
    : t(err instanceof ClientResponseError && err.status === 0 ? "form.offline" : "form.unexpected");

/** "Enviarme una prueba": the previewed mail, in the previewed layout, to the admin's own address. */
export function TestMailButton({ template, mail }: { template: MailTemplate; mail: MailKey }) {
  const send = useMutation({ mutationFn: () => sendTestMail(template, mail) });
  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={send.isPending}
        onClick={() => send.mutate()}
        className="text-base"
      >
        {send.isPending ? t("mailAdmin.testSending") : t("mailAdmin.test")}
      </Button>
      {send.isError && (
        <p role="alert" className="text-base font-medium">
          {failure(send.error)}
        </p>
      )}
      {send.isSuccess && (
        <p role="status" className="text-base">
          {t("mailAdmin.testSent", { email: send.data })}
        </p>
      )}
    </div>
  );
}
