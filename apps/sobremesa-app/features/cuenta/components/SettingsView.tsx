"use client";

import { useQuery } from "@tanstack/react-query";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { accountQuery } from "../queries";
import { DeleteAccountRequest } from "./DeleteAccountRequest";
import { PasswordForm } from "./PasswordForm";
import { SettingsForm } from "./SettingsForm";

const heading = "font-titulo text-2xl font-bold text-cafe italic md:text-4xl";

/** /cuenta/configuracion: preferences, password change and cancelling the account. Rendered inside RequireSession. */
export function SettingsView() {
  const session = useSession();
  const id = session?.id ?? "";
  const account = useQuery({ ...accountQuery(id), enabled: !!id });
  if (!session) return null;
  return (
    <div className="flex w-full max-w-2xl flex-col gap-12">
      <section aria-labelledby="preferencias" className="flex flex-col gap-6">
        <h2 id="preferencias" className={heading}>
          {t("settings.preferences")}
        </h2>
        {account.isError && (
          <p role="alert" className="text-lg">
            {t("profile.loadError")}
          </p>
        )}
        {account.data && <SettingsForm account={account.data} />}
      </section>
      <section aria-labelledby="contrasena" className="flex flex-col gap-6">
        <h2 id="contrasena" className={heading}>
          {t("settings.passwordTitle")}
        </h2>
        <PasswordForm account={session} />
      </section>
      <section aria-labelledby="cancelar-cuenta" className="flex flex-col gap-6">
        <h2 id="cancelar-cuenta" className={heading}>
          {t("deleteAccount.title")}
        </h2>
        <DeleteAccountRequest email={session.email} />
      </section>
    </div>
  );
}
