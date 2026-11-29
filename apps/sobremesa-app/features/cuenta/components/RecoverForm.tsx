"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { requestPasswordReset } from "../queries";
import { recoverSchema, type RecoverValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";
import { TextField } from "./TextField";

/** /recuperar: asks PocketBase to mail a link to /restablecer. The answer is the same whether the account exists or
 *  not, so nobody can find out who has one here. */
export function RecoverForm() {
  const [sent, setSent] = useState(false);
  const form = useForm<RecoverValues>({ resolver: zodResolver(recoverSchema), defaultValues: { email: "" } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setSent(false);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      showServerErrors(form, err);
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <TextField
          id="email"
          type="email"
          autoComplete="email"
          label={t("auth.email")}
          error={errors.email?.message}
          {...form.register("email")}
        />
        <FormMessage error={errors.root?.message} success={sent ? t("recover.sent") : undefined} />
        <Button type="submit" variant="secondary" size="lg" disabled={isSubmitting} className="text-base">
          {t("recover.submit")}
        </Button>
      </form>
      <p className="text-base">
        <Link href="/entrar" className="underline">
          {t("recover.back")}
        </Link>
      </p>
    </div>
  );
}
