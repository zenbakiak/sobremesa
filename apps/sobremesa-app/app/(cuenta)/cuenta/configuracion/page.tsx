import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SettingsView } from "@/features/cuenta/components/SettingsView";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("settings.title") };

export default function SettingsPage() {
  return (
    <AccountPage title={t("settings.title")}>
      <SettingsView />
    </AccountPage>
  );
}
