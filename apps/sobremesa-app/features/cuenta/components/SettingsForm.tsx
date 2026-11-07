"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { t } from "@/lib/i18n";
import { type Account, accountQuery, updateSettings } from "../queries";
import { LOCALES, settingsSchema, type SettingsValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";
import { StaleNotice } from "./StaleNotice";
import { useAccountLive } from "./useAccountLive";

/** A stored locale outside the offered ones (or none yet) shows as Spanish. */
const valuesOf = (a: Account): SettingsValues => ({
  emailVisibility: a.emailVisibility,
  locale: LOCALES.find((l) => l === a.locale) ?? "es",
});

/** Email visibility and interface language. */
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
      <Controller
        control={form.control}
        name="emailVisibility"
        render={({ field }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="emailVisibility" className="text-base">
                {t("settings.emailVisibility")}
              </FieldLabel>
              <FieldDescription id="emailVisibility-hint">
                {t("settings.emailVisibilityHint")}
              </FieldDescription>
            </FieldContent>
            <Switch
              id="emailVisibility"
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              aria-describedby="emailVisibility-hint"
              className="data-[state=checked]:bg-secondary data-[state=unchecked]:bg-muted-foreground"
            />
          </Field>
        )}
      />
      <Field>
        <FieldLabel htmlFor="locale" className="text-base">
          {t("settings.locale")}
        </FieldLabel>
        <NativeSelect
          id="locale"
          aria-describedby="locale-hint"
          aria-invalid={!!errors.locale}
          className="h-11 text-base"
          {...form.register("locale")}
        >
          {LOCALES.map((l) => (
            <NativeSelectOption key={l} value={l}>
              {t(`settings.locale.${l}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription id="locale-hint">{t("settings.localeHint")}</FieldDescription>
        {errors.locale && <FieldError>{errors.locale.message}</FieldError>}
      </Field>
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
