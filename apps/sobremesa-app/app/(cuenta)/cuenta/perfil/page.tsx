import type { Metadata } from "next";
import Link from "next/link";
import { SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { ProfileView } from "@/features/cuenta/components/ProfileView";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("profile.title") };

// "Configurar cuenta" beside the title (PRD-24): the account settings, for every signed-in person.
export default function ProfilePage() {
  return (
    <AccountPage
      title={t("profile.title")}
      aside={
        <Button asChild variant="outline" className="bg-transparent text-foreground">
          <Link href="/cuenta/configuracion">
            <SettingsIcon aria-hidden />
            {t("account.configureAccount")}
          </Link>
        </Button>
      }
    >
      <ProfileView />
    </AccountPage>
  );
}
