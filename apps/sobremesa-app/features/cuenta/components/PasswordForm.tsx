"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { type Account, changePassword } from "../queries";
import { passwordSchema, type PasswordValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";
import { TextField } from "./TextField";

const empty: PasswordValues = { oldPassword: "", password: "", passwordConfirm: "" };

/** Changes the password with the current one; the session continues with a new token. */
export function PasswordForm({ account }: { account: Pick<Account, "id" | "email"> }) {
  const [saved, setSaved] = useState(false);
  const form = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: empty });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setSaved(false);
    try {
      await changePassword(account, values);
      form.reset(empty);
      setSaved(true);
    } catch (err) {
      showServerErrors(form, err);
    }
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      {/* Lets password managers file the new password under the right account. */}
      <input type="email" autoComplete="username" value={account.email} readOnly hidden />
      <TextField
        id="oldPassword"
        type="password"
        autoComplete="current-password"
        label={t("settings.oldPassword")}
        error={errors.oldPassword?.message}
        {...form.register("oldPassword")}
      />
      <TextField
        id="newPassword"
        type="password"
        autoComplete="new-password"
        label={t("settings.newPassword")}
        error={errors.password?.message}
        {...form.register("password")}
      />
      <TextField
        id="newPasswordConfirm"
        type="password"
        autoComplete="new-password"
        label={t("settings.passwordConfirm")}
        error={errors.passwordConfirm?.message}
        {...form.register("passwordConfirm")}
      />
      <FormMessage error={errors.root?.message} success={saved ? t("settings.passwordSaved") : undefined} />
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        disabled={isSubmitting}
        className="self-start text-base"
      >
        {t("settings.passwordSubmit")}
      </Button>
    </form>
  );
}
