"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientResponseError } from "pocketbase";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { confirmPasswordReset } from "../queries";
import { resetSchema, type ResetValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";
import { TextField } from "./TextField";

/** PocketBase refuses an altered, expired or used link as an error on `token`, a field this form doesn't have. */
const badToken = (err: unknown) => err instanceof ClientResponseError && !!err.response?.data?.token;

/** /restablecer?token=…: the new password, twice; then on to /entrar, which says it changed. Without a token (or with
 *  one the server refuses) it offers to ask for another link. */
export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", passwordConfirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await confirmPasswordReset(token, values);
      router.push("/entrar?restablecida=1");
    } catch (err) {
      if (badToken(err)) form.setError("root", { message: t("reset.invalid") });
      else showServerErrors(form, err);
    }
  });

  const again = (
    <p className="text-base">
      <Link href="/recuperar" className="underline">
        {t("reset.again")}
      </Link>
    </p>
  );
  if (!token)
    return (
      <div className="flex flex-col gap-6">
        <FormMessage error={t("reset.invalid")} />
        {again}
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <TextField
          id="password"
          type="password"
          autoComplete="new-password"
          label={t("settings.newPassword")}
          error={errors.password?.message}
          {...form.register("password")}
        />
        <TextField
          id="passwordConfirm"
          type="password"
          autoComplete="new-password"
          label={t("settings.passwordConfirm")}
          error={errors.passwordConfirm?.message}
          {...form.register("passwordConfirm")}
        />
        <FormMessage error={errors.root?.message} />
        <Button type="submit" variant="secondary" size="lg" disabled={isSubmitting} className="text-base">
          {t("reset.submit")}
        </Button>
      </form>
      {again}
    </div>
  );
}
