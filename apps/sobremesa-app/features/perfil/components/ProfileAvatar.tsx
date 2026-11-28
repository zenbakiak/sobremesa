import { UserIcon } from "lucide-react";
import type { PublicProfile } from "@sobremesa/shared";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { initials } from "../params";

/** The round photo of a profile; without one (or until it loads) the initials, and without a name a generic icon. */
export function ProfileAvatar({ profile, className }: { profile: PublicProfile; className?: string }) {
  const letters = initials(profile.name);
  return (
    <Avatar className={className}>
      {profile.avatar && (
        <AvatarImage
          src={fileUrl({ collectionId: "_pb_users_auth_", id: profile.id }, profile.avatar)}
          alt={t("profile.avatarAlt", { name: profile.name })}
          className="object-cover"
        />
      )}
      <AvatarFallback data-slot="initials" className="bg-hueso font-titulo text-4xl text-cafe md:text-6xl">
        {letters || <UserIcon aria-hidden className="size-1/2" />}
      </AvatarFallback>
    </Avatar>
  );
}
