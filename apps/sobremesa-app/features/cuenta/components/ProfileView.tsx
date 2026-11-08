"use client";

import { useQuery } from "@tanstack/react-query";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { accountQuery } from "../queries";
import { ProfileForm } from "./ProfileForm";

/** /cuenta/perfil: the profile form (the person's recipes and memories live in /plataforma). Rendered inside
 *  RequireSession. */
export function ProfileView() {
  const session = useSession();
  const id = session?.id ?? "";
  const account = useQuery({ ...accountQuery(id), enabled: !!id });
  if (!session) return null;
  return (
    <>
      {account.isError && (
        <p role="alert" className="text-lg">
          {t("profile.loadError")}
        </p>
      )}
      {account.data && <ProfileForm account={account.data} />}
    </>
  );
}
