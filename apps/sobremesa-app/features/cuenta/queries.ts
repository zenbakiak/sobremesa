import { queryOptions } from "@tanstack/react-query";
import type { MemoryCardData } from "@/components/MemoryCard";
import type { RecipeCardData } from "@/components/RecipeCard";
import { pb } from "@/lib/pb";
import type { Session } from "@/lib/session";
import type { PasswordValues, ProfileValues, SettingsValues } from "./schemas";

export type Account = NonNullable<Session>;

/** The signed-in person's own record, fresh from the server (the copy in the auth store may be old). */
export const accountQuery = (id: string) =>
  queryOptions({
    queryKey: ["users", id],
    queryFn: () => pb().collection("users").getOne<Account>(id, { requestKey: null }),
  });

const published = (authorId: string) =>
  pb().filter('status = "published" && author = {:id}', { id: authorId });

/** Recipes and memories the person has published, newest first, for their profile. */
export const myRecipesQuery = (authorId: string) =>
  queryOptions({
    queryKey: ["recipes", "author", authorId],
    queryFn: () =>
      pb()
        .collection("recipes")
        .getFullList<RecipeCardData>({
          filter: published(authorId),
          sort: "-published_at",
          expand: "author,terms",
          requestKey: null,
        }),
  });

export const myMemoriesQuery = (authorId: string) =>
  queryOptions({
    queryKey: ["notes", "author", authorId],
    queryFn: () =>
      pb()
        .collection("notes")
        .getFullList<MemoryCardData>({
          filter: published(authorId),
          sort: "-published_at",
          expand: "author,terms",
          requestKey: null,
        }),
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
