// /plataforma/correos (PRD-20): the mail layout every mail goes out with, and the server's rendering of each mail in
// each layout. Admins only: the API rules of `mail_settings` and the routes deny anyone else (docs/api.md).

import { queryOptions } from "@tanstack/react-query";
import type { MailKey, MailPreview, MailSettings, MailTemplate } from "@sobremesa/shared";
import { pb } from "@/lib/pb";

export const TEMPLATES: MailTemplate[] = ["cenefa", "mosaico", "carta"];
export const MAILS: MailKey[] = [
  "verify",
  "welcome",
  "likes",
  "follow_up",
  "reset_password",
  "delete_account",
];

export const MAIL_SETTINGS_KEY = ["mail_settings"] as const;

/** The one record of `mail_settings` (none for a non-admin, whom the list rule gives nothing). */
export const mailSettingsQuery = () =>
  queryOptions({
    queryKey: MAIL_SETTINGS_KEY,
    queryFn: async () =>
      (await pb().collection("mail_settings").getFullList<MailSettings>({ requestKey: null }))[0] ?? null,
  });

export const saveTemplate = (id: string, template: MailTemplate) =>
  pb().collection("mail_settings").update<MailSettings>(id, { template });

/** The mail as the server renders it, with sample data: its subject, HTML (for an iframe's srcdoc, which, unlike a
 *  src, needs no token) and plain text. */
export const mailPreviewQuery = (template: MailTemplate, mail: MailKey) =>
  queryOptions({
    queryKey: ["mail-preview", template, mail],
    queryFn: () =>
      pb().send<MailPreview>(`/api/sobremesa/mail/preview/${template}/${mail}`, {
        query: { format: "json" },
        requestKey: null,
      }),
    staleTime: Infinity,
  });

/** Sends the mail with sample data to the admin's own address; returns that address. */
export const sendTestMail = (template: MailTemplate, mail: MailKey) =>
  pb()
    .send<{ sent_to: string }>("/api/sobremesa/mail/test", { method: "POST", body: { template, mail } })
    .then((r) => r.sent_to);
