import { queryOptions } from "@tanstack/react-query";
import { pb } from "@/lib/pb";
import type { Session } from "@/lib/session";
import type { PasswordValues, ProfileValues, ResetValues, SettingsValues } from "./schemas";

export type Account = NonNullable<Session>;

/** The signed-in person's own record, fresh from the server (the copy in the auth store may be old). */
export const accountQuery = (id: string) =>
  queryOptions({
    queryKey: ["users", id],
    queryFn: () => pb().collection("users").getOne<Account>(id, { requestKey: null }),
  });

/** Saves the profile. The avatar goes only when a new file was picked (a FormData upload). Updating one's own record
 *  also refreshes the auth store, so the header menu shows the new name. */
export function updateProfile(id: string, { avatar, ...fields }: ProfileValues) {
  return pb()
    .collection("users")
    .update<Account>(id, avatar ? { ...fields, avatar } : fields);
}

export function updateSettings(id: string, values: SettingsValues) {
  return pb().collection("users").update<Account>(id, values);
}

/** Changes the password. PocketBase invalidates every token of the account, so it signs in again with the new one. */
export async function changePassword(account: Pick<Account, "id" | "email">, values: PasswordValues) {
  await pb().collection("users").update(account.id, values);
  await pb().collection("users").authWithPassword(account.email, values.password);
}

// Mails of the account (PRD-20, docs/api.md). PocketBase answers the requests for a mail with 204 whether the
// account exists or not, so the pages never tell.

/** Mails a link to /restablecer. */
export const requestPasswordReset = (email: string) =>
  pb().collection("users").requestPasswordReset(email, { requestKey: null });

export const confirmPasswordReset = (token: string, { password, passwordConfirm }: ResetValues) =>
  pb().collection("users").confirmPasswordReset(token, password, passwordConfirm, { requestKey: null });

/** Mails the verification link again (the server sends at most one a minute). */
export const requestVerification = (email: string) =>
  pb().collection("users").requestVerification(email, { requestKey: null });

export const confirmVerification = (token: string) =>
  pb().collection("users").confirmVerification(token, { requestKey: null });

/** Mails "¿Te vas?" with the link to /cuenta/baja (needs the session; 429 within a minute of the last one). */
export const requestAccountDeletion = () =>
  pb().send("/api/sobremesa/account/delete-request", { method: "POST", requestKey: null });

/** Cancels the account of the mailed token (no session needed): it is anonymized, its published work stays. */
export const deleteAccount = (token: string) =>
  pb().send("/api/sobremesa/account/delete", { method: "POST", body: { token }, requestKey: null });

/** OAuth2 providers configured for `users` (none in a fresh install). */
export const authMethodsQuery = queryOptions({
  queryKey: ["users", "auth-methods"],
  queryFn: () =>
    pb()
      .collection("users")
      .listAuthMethods({ requestKey: null })
      .then((m) => (m.oauth2.enabled ? m.oauth2.providers : [])),
  staleTime: Infinity,
});
