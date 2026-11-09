"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { Account } from "../queries";

/** The current profile photo (or the initial) and a file input to replace it. */
export function AvatarField({
  account,
  error,
  inputKey,
  onPick,
}: {
  account: Account;
  error?: string;
  /** Changes after a save so the input forgets the uploaded file. */
  inputKey: string;
  onPick: (file: File | undefined) => void;
}) {
  const describedBy = ["avatar-hint", error && "avatar-error"].filter(Boolean).join(" ");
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
          accept="image/*"
          aria-invalid={!!error}
          aria-describedby={describedBy}
          onChange={(e) => onPick(e.target.files?.[0])}
          className="h-11 flex-1 text-base"
        />
      </div>
      <FieldDescription id="avatar-hint">{t("profile.avatarHint")}</FieldDescription>
      {error && <FieldError id="avatar-error">{error}</FieldError>}
    </Field>
  );
}
