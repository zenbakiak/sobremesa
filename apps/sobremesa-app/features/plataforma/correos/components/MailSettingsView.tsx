"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MailKey, MailSettings, MailTemplate } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { MAIL_SETTINGS_KEY, MAILS, mailSettingsQuery, saveTemplate, TEMPLATES } from "../queries";
import { MailPreviewFrame } from "./MailPreviewFrame";
import { MailSelect } from "./MailSelect";
import { TestMailButton } from "./TestMailButton";

const templateName = (template: MailTemplate) => t(`mailAdmin.template.${template}`);

/** The layout picker and the preview of every mail. Picking a layout previews it at once; "Usar esta plantilla"
 *  makes it the one every mail goes out with. */
function MailSettingsForm({ settings }: { settings: MailSettings }) {
  const queryClient = useQueryClient();
  const [template, setTemplate] = useState(settings.template);
  const [mail, setMail] = useState<MailKey>("welcome");
  const save = useMutation({
    mutationFn: () => saveTemplate(settings.id, template),
    onSuccess: (record) => queryClient.setQueryData(MAIL_SETTINGS_KEY, record),
  });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <MailSelect
            id="mail-template"
            label={t("mailAdmin.template")}
            prefix="mailAdmin.template"
            options={TEMPLATES}
            value={template}
            onChange={(next) => {
              setTemplate(next);
              save.reset();
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={template === settings.template || save.isPending}
            onClick={() => save.mutate()}
            className="text-base"
          >
            {t("mailAdmin.save")}
          </Button>
        </div>
        <p className="text-base text-muted-foreground">
          {t("mailAdmin.active", { template: templateName(settings.template) })}
        </p>
        {save.isError && (
          <p role="alert" className="text-base font-medium">
            {t("form.rejected")}
          </p>
        )}
        {save.isSuccess && (
          <p role="status" className="text-base">
            {t("mailAdmin.saved", { template: templateName(settings.template) })}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <MailSelect
          id="mail-key"
          label={t("mailAdmin.mail")}
          prefix="mailAdmin.mail"
          options={MAILS}
          value={mail}
          onChange={setMail}
        />
        <TestMailButton template={template} mail={mail} />
      </div>
      <MailPreviewFrame template={template} mail={mail} />
    </div>
  );
}

/** /plataforma/correos (PRD-20): loads the one `mail_settings` record, then its form. */
export function MailSettingsView() {
  const settings = useQuery(mailSettingsQuery());
  if (settings.isError || settings.data === null)
    return (
      <p role="alert" className="text-lg">
        {t("mailAdmin.loadError")}
      </p>
    );
  if (!settings.data)
    return (
      <p role="status" className="text-lg">
        {t("mailAdmin.loading")}
      </p>
    );
  return <MailSettingsForm settings={settings.data} />;
}
