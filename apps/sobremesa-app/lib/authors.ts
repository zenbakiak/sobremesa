import type { User } from "@sobremesa/shared";
import { t } from "./i18n";
import { profileHref } from "./site-config";

/** How an author's name shows: a link to their profile (PRD-17), or "Invitadx" as plain text when the account was
 *  cancelled (PRD-20: it has no profile any more). Nothing without the expanded author. */
export function authorLink(
  id: string | undefined,
  user: Pick<User, "name" | "deleted"> | undefined,
): { name: string; href?: string } | undefined {
  if (!id || !user) return undefined;
  if (user.deleted) return { name: t("author.deleted") };
  return user.name ? { name: user.name, href: profileHref(id) } : undefined;
}
