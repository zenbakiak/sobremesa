"use client";

import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { IMAGE_TYPES, imageProblem, prepareImage } from "@/lib/images";
import { fileUrl } from "@/lib/pb";
import type { Account } from "../queries";

/** The current profile photo (or the initial) and a file input to replace it. The photo picked is made smaller
 *  (800 px: it is shown at 80) before it reaches the form; `onProblem` gets why it couldn't be. */
export function AvatarField({
  account,
  error,
  inputKey,
  onPick,
  onProblem,
}: {
  account: Account;
  error?: string;
  /** Changes after a save so the input forgets the uploaded file. */
  inputKey: string;
  onPick: (file: File | undefined) => void;
  onProblem: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const describedBy = ["avatar-hint", error && "avatar-error"].filter(Boolean).join(" ");

  const pick = async (file: File | undefined) => {
    if (!file) return onPick(undefined);
    const problem = imageProblem(file);
    if (problem) return onProblem(problem);
    setBusy(true);
    try {
      onPick(await prepareImage(file, { maxSide: 800 }));
    } catch (err) {
      console.error("avatar: could not compress", err);
      onProblem(t("images.unreadable"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor="avatar" className="text-base">
        {t("profile.avatar")}
      </FieldLabel>
      <div className="flex items-center gap-4">
        <Avatar className="size-20">
          {account.avatar && (
            <AvatarImage
              src={fileUrl(account, account.avatar)}
              alt={t("profile.avatarAlt", { name: account.name })}
              className="object-cover"
            />
          )}
          <AvatarFallback className="font-titulo text-3xl text-foreground">
            {account.name.trim().charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <Input
          key={inputKey}
          id="avatar"
          type="file"
          accept={IMAGE_TYPES.join(",")}
          disabled={busy}
          aria-busy={busy || undefined}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          onChange={(e) => void pick(e.target.files?.[0])}
          className="h-11 flex-1 text-base"
        />
      </div>
      <FieldDescription id="avatar-hint">
        {t(busy ? "profile.avatarBusy" : "profile.avatarHint")}
      </FieldDescription>
      {error && <FieldError id="avatar-error">{error}</FieldError>}
    </Field>
  );
}
