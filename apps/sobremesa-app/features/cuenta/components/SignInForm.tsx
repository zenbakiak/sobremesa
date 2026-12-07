"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { pb } from "@/lib/pb";
import { authHref } from "../next";
import { signInSchema, type SignInValues } from "../schemas";
import { isSuspended, showServerErrors } from "../server-errors";
import { AccountSuspended } from "./AccountSuspended";
import { FormMessage } from "./FormMessage";
import { OAuthButtons } from "./OAuthButtons";
import { TextField } from "./TextField";
import { useReturnAfterSignIn } from "./useReturnAfterSignIn";

/** Email and password sign-in; on success the session change sends the person on to `next`. `reset`: they come from
 *  /restablecer, so it says the password changed. */
export function SignInForm({ next, reset = false }: { next: string; reset?: boolean }) {
  useReturnAfterSignIn(next);
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    try {
      await pb().collection("users").authWithPassword(email, password);
    } catch (err) {
      if (isSuspended(err)) form.setError("root", { type: "suspended" });
      else showServerErrors(form, err, t("auth.wrongCredentials"));
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <OAuthButtons />
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <TextField
          id="email"
          type="email"
          autoComplete="email"
          label={t("auth.email")}
          error={errors.email?.message}
          {...form.register("email")}
        />
        <TextField
          id="password"
          type="password"
          autoComplete="current-password"
          label={t("auth.password")}
          error={errors.password?.message}
          {...form.register("password")}
        />
        <Link href="/recuperar" className="self-start text-base underline">
          {t("auth.forgot")}
        </Link>
        <FormMessage
          error={errors.root?.type === "suspended" ? <AccountSuspended /> : errors.root?.message}
          success={reset ? t("auth.passwordReset") : undefined}
        />
        <Button type="submit" variant="secondary" disabled={isSubmitting}>
          {t("auth.submitSignIn")}
        </Button>
      </form>
      <p className="text-base">
        {t("auth.noAccount")}{" "}
        <Link href={authHref("/registro", next)} className="underline">
          {t("auth.toSignUp")}
        </Link>
      </p>
    </div>
  );
}
