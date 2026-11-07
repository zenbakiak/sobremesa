import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { ProfileView } from "@/features/cuenta/components/ProfileView";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("profile.title") };

export default function ProfilePage() {
  return (
    <AccountPage title={t("profile.title")}>
      <ProfileView />
    </AccountPage>
  );
}
