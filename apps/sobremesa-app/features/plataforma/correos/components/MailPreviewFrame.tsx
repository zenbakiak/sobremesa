"use client";

import { useQuery } from "@tanstack/react-query";
import type { MailKey, MailTemplate } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { mailPreviewQuery } from "../queries";

/** The mail as it goes out: its subject and the server's HTML in a sandboxed iframe (`srcdoc`: a `src` would not carry
 *  the admin's token), 600 px wide at most like the mail itself. */
export function MailPreviewFrame({ template, mail }: { template: MailTemplate; mail: MailKey }) {
  const preview = useQuery(mailPreviewQuery(template, mail));
  const title = t("mailAdmin.preview", {
    mail: t(`mailAdmin.mail.${mail}`),
    template: t(`mailAdmin.template.${template}`),
  });
  if (preview.isError)
    return (
      <p role="alert" className="text-lg">
        {t("mailAdmin.previewError")}
      </p>
    );
  if (!preview.data)
    return (
      <p role="status" className="text-lg">
        {t("mailAdmin.loading")}
      </p>
    );
  return (
    <figure className="flex w-full max-w-150 flex-col gap-3">
      <figcaption className="text-base font-semibold">
        {t("mailAdmin.subject", { subject: preview.data.subject })}
      </figcaption>
      <iframe
        title={title}
        srcDoc={preview.data.html}
        sandbox=""
        className="h-200 w-full rounded-md border bg-white"
      />
    </figure>
  );
}
