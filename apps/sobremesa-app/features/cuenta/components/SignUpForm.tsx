"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { pb } from "@/lib/pb";
import { authHref } from "../next";
import { signUpSchema, type SignUpValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";
import { OAuthButtons } from "./OAuthButtons";
import { TextField } from "./TextField";
import { useReturnAfterSignIn } from "./useReturnAfterSignIn";

/** Creates a `users` record (the server makes it an author) and signs in with it. */
export function SignUpForm({ next }: { next: string }) {
  useReturnAfterSignIn(next);
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "", passwordConfirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await pb().collection("users").create(values);
      await pb().collection("users").authWithPassword(values.email, values.password);
    } catch (err) {
      showServerErrors(form, err);
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <OAuthButtons />
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <TextField
          id="name"
          autoComplete="name"
          label={t("auth.name")}
          error={errors.name?.message}
          {...form.register("name")}
        />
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
          autoComplete="new-password"
          label={t("auth.password")}
          error={errors.password?.message}
          {...form.register("password")}
        />
        <TextField
          id="passwordConfirm"
          type="password"
          autoComplete="new-password"
          label={t("auth.passwordConfirm")}
          error={errors.passwordConfirm?.message}
          {...form.register("passwordConfirm")}
        />
        <FormMessage error={errors.root?.message} />
        <Button type="submit" variant="secondary" size="lg" disabled={isSubmitting} className="text-base">
          {t("auth.submitSignUp")}
        </Button>
      </form>
      <p className="text-base">
        {t("auth.haveAccount")}{" "}
        <Link href={authHref("/entrar", next)} className="underline">
          {t("auth.toSignIn")}
        </Link>
      </p>
    </div>
  );
}
