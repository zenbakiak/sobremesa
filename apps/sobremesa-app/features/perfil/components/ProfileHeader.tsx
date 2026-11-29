import type { PublicProfile } from "@sobremesa/shared";
import { pluralKey, t, tAround } from "@/lib/i18n";
import { profileName } from "../meta";
import { EditProfileLink } from "./EditProfileLink";
import { ProfileAvatar } from "./ProfileAvatar";

/** "20 recetas" with the number in bold. */
function Count({ keyName, n }: { keyName: string; n: number }) {
  const [before, after] = tAround(pluralKey(keyName, n), "n");
  return (
    <li>
      {before}
      <strong className="font-semibold">{n}</strong>
      {after}
    </li>
  );
}

/** Top of a profile (Profile-*.png): the band of rosettes under the cenefa, the round photo over its edge, the name,
 *  "N recetas · N likes", "Editar perfil" for its owner and the bio as plain text with its line breaks. */
export function ProfileHeader({ profile }: { profile: PublicProfile }) {
  const name = profileName(profile);
  return (
    <header>
      <div aria-hidden className="perfil-cabecera h-32 md:h-48" />
      <div className="mx-auto flex w-full max-w-contenido flex-col gap-6 px-5 md:gap-10 md:px-15">
        <div className="flex flex-col gap-4 md:pl-6">
          <ProfileAvatar profile={profile} className="-mt-14 size-28 md:-mt-22 md:size-45" />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h1 className="font-titulo text-3xl font-semibold tracking-wide text-perfil-nombre md:text-4xl">
                {name}
              </h1>
              <ul aria-label={t("perfil.counts", { name })} className="flex gap-4 font-cuenta text-sm">
                <Count keyName="perfil.recipes" n={profile.recipes} />
                <Count keyName="perfil.likes" n={profile.likes} />
              </ul>
            </div>
            <EditProfileLink id={profile.id} />
          </div>
        </div>
        {profile.bio.trim() && (
          <p className="font-cuenta text-base/7 whitespace-pre-line text-perfil-nombre md:text-lg/8">
            {profile.bio.trim()}
          </p>
        )}
      </div>
    </header>
  );
}
