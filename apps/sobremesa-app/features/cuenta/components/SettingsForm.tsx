"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { t } from "@/lib/i18n";
import { type Account, accountQuery, updateSettings } from "../queries";
import { settingsSchema, type SettingsValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";
import { StaleNotice } from "./StaleNotice";
import { useAccountLive } from "./useAccountLive";

// show_favorites and email_notifications are true for every account (the server's default); a record without them (an
// old session) shows them on.
const valuesOf = (a: Account): SettingsValues => ({
  emailVisibility: a.emailVisibility,
  show_favorites: a.show_favorites ?? true,
  email_notifications: a.email_notifications ?? true,
});

/** The switches, by field, with the key of their label (and of its hint, `<key>Hint`). */
const SWITCHES = [
  { name: "emailVisibility", label: "settings.emailVisibility" },
  { name: "show_favorites", label: "settings.showFavorites" },
  { name: "email_notifications", label: "settings.emailNotifications" },
] as const;

function SettingSwitch({
  id,
  label,
  checked,
  onCheckedChange,
  onBlur,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  onBlur: () => void;
}) {
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={id} className="text-base">
          {t(label)}
        </FieldLabel>
        <FieldDescription id={`${id}-hint`}>{t(`${label}Hint`)}</FieldDescription>
      </FieldContent>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        onBlur={onBlur}
        aria-describedby={`${id}-hint`}
        className="data-[state=checked]:bg-secondary data-[state=unchecked]:bg-muted-foreground"
      />
    </Field>
  );
}

/** Email visibility, whether the public profile lists one's favorites (PRD-17) and the notification mails (the hearts
 *  digest and the weekly follow-up, PRD-20). Accounts stay in Spanish (the
 *  server sets `locale`), so the stored one is never sent. */
export function SettingsForm({ account: initial }: { account: Account }) {
  const queryClient = useQueryClient();
  const [account, setAccount] = useState(initial);
  const [saved, setSaved] = useState(false);
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: valuesOf(initial),
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  const take = (record: Account) => {
    setAccount(record);
    form.reset(valuesOf(record));
  };
  const stale = useAccountLive(account, account.updated, isDirty, take);

  const onSubmit = form.handleSubmit(async (values) => {
    setSaved(false);
    try {
      const record = await updateSettings(account.id, values);
      queryClient.setQueryData(accountQuery(account.id).queryKey, record);
      take(record);
      setSaved(true);
    } catch (err) {
      showServerErrors(form, err);
    }
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      {stale && <StaleNotice />}
      {SWITCHES.map(({ name, label }) => (
        <Controller
          key={name}
          control={form.control}
          name={name}
          render={({ field }) => (
            <SettingSwitch
              id={name}
              label={label}
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      ))}
      <FormMessage error={errors.root?.message} success={saved && !isDirty ? t("form.saved") : undefined} />
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        disabled={isSubmitting}
        className="self-start text-base"
      >
        {isSubmitting ? t("form.saving") : t("form.save")}
      </Button>
    </form>
  );
}
