import type { PublicProfile } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import type { ProfileSection } from "../params";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileTabs } from "./ProfileTabs";

/** A profile page: its header, the tabs and the section (`children`), on the page's cream. */
export function ProfileShell({
  profile,
  section,
  children,
}: {
  profile: PublicProfile;
  section: ProfileSection;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-perfil-fondo pb-20">
      <ProfileHeader profile={profile} />
      <div className="contenedor mt-10 flex flex-col gap-10 md:mt-14">
        <ProfileTabs id={profile.id} active={section} />
        <section aria-label={t(`perfil.section.${section}`)} className="flex flex-col gap-10">
          {children}
        </section>
      </div>
    </div>
  );
}
