import { z } from "zod";
import { t } from "@/lib/i18n";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@/lib/images";

// Form rules mirror the `users` collection (server/migrations/1_initial.go and PocketBase's auth fields) so people
// see the problem before sending; the server still decides and its errors show on the same fields.

export const PASSWORD_MIN = 8;
export const NAME_MAX = 255;
export const BIO_MAX = 2000;

const email = z.email(t("form.emailInvalid"));
const newPassword = z.string().min(PASSWORD_MIN, t("form.passwordMin", { n: PASSWORD_MIN }));
const required = z.string().min(1, t("form.required"));
const name = z
  .string()
  .trim()
  .min(1, t("form.required"))
  .max(NAME_MAX, t("form.tooLong", { n: NAME_MAX }));

/** Both new-password fields must match; the error belongs to the confirmation. */
const confirmed = <T extends { password: string; passwordConfirm: string }>(v: T) =>
  v.password === v.passwordConfirm;
const mismatch = { message: t("form.passwordMismatch"), path: ["passwordConfirm"] };

export const signInSchema = z.object({ email, password: required });

export const signUpSchema = z
  .object({ name, email, password: newPassword, passwordConfirm: z.string() })
  .refine(confirmed, mismatch);

export const profileSchema = z.object({
  name,
  bio: z.string().max(BIO_MAX, t("form.tooLong", { n: BIO_MAX })),
  avatar: z
    .instanceof(File)
    .refine((f) => IMAGE_TYPES.includes(f.type), t("form.avatarType"))
    // The photo is made smaller when it is picked (AvatarField): this checks the prepared file.
    .refine((f) => f.size <= IMAGE_MAX_BYTES, t("form.avatarSize", { n: IMAGE_MAX_BYTES / 1024 / 1024 }))
    .optional(),
});

export const settingsSchema = z.object({
  emailVisibility: z.boolean(),
  show_favorites: z.boolean(),
  email_notifications: z.boolean(),
});

export const passwordSchema = z
  .object({ oldPassword: required, password: newPassword, passwordConfirm: z.string() })
  .refine(confirmed, mismatch);

export const recoverSchema = z.object({ email });

/** The new password of /restablecer (the token comes in the link). */
export const resetSchema = z
  .object({ password: newPassword, passwordConfirm: z.string() })
  .refine(confirmed, mismatch);

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
export type SettingsValues = z.infer<typeof settingsSchema>;
export type PasswordValues = z.infer<typeof passwordSchema>;
export type RecoverValues = z.infer<typeof recoverSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
