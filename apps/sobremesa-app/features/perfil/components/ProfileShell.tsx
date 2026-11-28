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
      <div className="mx-auto mt-10 flex w-full max-w-contenido flex-col gap-10 px-5 md:mt-14 md:px-15">
        <ProfileTabs id={profile.id} active={section} />
        <section aria-label={t(`perfil.section.${section}`)} className="flex flex-col gap-10">
          {children}
        </section>
      </div>
    </div>
  );
}
