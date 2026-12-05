"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import posthog from "posthog-js";
import { type Account, accountQuery, updateProfile } from "../queries";
import { profileSchema, type ProfileValues } from "../schemas";
import { showServerErrors } from "../server-errors";
import { AvatarField } from "./AvatarField";
import { FormMessage } from "./FormMessage";
import { StaleNotice } from "./StaleNotice";
import { TextField } from "./TextField";
import { useAccountLive } from "./useAccountLive";

const valuesOf = (a: Account): ProfileValues => ({ name: a.name, bio: a.bio ?? "", avatar: undefined });

/** Name, photo and bio of the signed-in person. */
export function ProfileForm({ account: initial }: { account: Account }) {
  const queryClient = useQueryClient();
  const [account, setAccount] = useState(initial);
  const [saved, setSaved] = useState(false);
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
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
      const record = await updateProfile(account.id, values);
      queryClient.setQueryData(accountQuery(account.id).queryKey, record);
      take(record);
      posthog.capture("profile_updated", { avatar_updated: values.avatar !== undefined });
      setSaved(true);
    } catch (err) {
      showServerErrors(form, err);
    }
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex w-full max-w-2xl flex-col gap-6">
      {stale && <StaleNotice />}
      <TextField
        id="name"
        autoComplete="name"
        label={t("auth.name")}
        error={errors.name?.message}
        {...form.register("name")}
      />
      <AvatarField
        account={account}
        error={errors.avatar?.message}
        inputKey={account.updated}
        onPick={(file) => form.setValue("avatar", file, { shouldDirty: true, shouldValidate: true })}
        onProblem={(message) => form.setError("avatar", { type: "file", message })}
      />
      <TextField
        id="bio"
        multiline
        label={t("profile.bio")}
        hint={t("profile.bioHint")}
        error={errors.bio?.message}
        {...form.register("bio")}
      />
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
