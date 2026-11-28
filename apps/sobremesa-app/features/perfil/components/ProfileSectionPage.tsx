import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { t } from "@/lib/i18n";
import { profileName } from "../meta";
import type { ProfileSection } from "../params";
import { getProfile, getProfileFavorites, getProfileMemories, getProfileRecipes } from "../queries";
import { ProfileFavorites } from "./ProfileFavorites";
import { ProfileMemories } from "./ProfileMemories";
import { ProfileRecipes } from "./ProfileRecipes";
import { ProfileShell } from "./ProfileShell";

/** A section of /perfil/<id> at `page`: 404 for an id that isn't a person. Published content changes: rendered per
 *  request, and again when the person's recipes or memories change (LiveRefresh). */
export async function ProfileSectionPage({
  id,
  section,
  page,
}: {
  id: string;
  section: ProfileSection;
  page: number;
}) {
  await connection();
  const profile = await getProfile(id);
  if (!profile) notFound();
  const filter = `author = "${profile.id}"`;
  return (
    <ProfileShell profile={profile} section={section}>
      {section === "recipes" && (
        <>
          <LiveRefresh subs={[{ collection: "recipes", filter }]} />
          <ProfileRecipes
            id={profile.id}
            section="recipes"
            list={await getProfileRecipes(profile.id, page)}
            empty={t("perfil.empty.recipes")}
          />
        </>
      )}
      {section === "memories" && (
        <>
          <LiveRefresh subs={[{ collection: "notes", filter }]} />
          <ProfileMemories id={profile.id} list={await getProfileMemories(profile.id, page)} />
        </>
      )}
      {section === "favorites" && (
        <ProfileFavorites
          id={profile.id}
          name={profileName(profile)}
          page={page}
          hidden={!profile.show_favorites}
          initial={await getProfileFavorites(profile.id, page)}
        />
      )}
    </ProfileShell>
  );
}
