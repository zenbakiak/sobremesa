import type { Metadata } from "next";
import { ProfileSectionPage } from "@/features/perfil/components/ProfileSectionPage";
import { profileMetadata, profileNotFoundMetadata } from "@/features/perfil/meta";
import { parsePage } from "@/features/perfil/params";
import { getProfile } from "@/features/perfil/queries";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const profile = await getProfile((await params).id);
  return profile
    ? profileMetadata(profile, "favorites", parsePage(await searchParams))
    : profileNotFoundMetadata;
}

// PRD-17: the recipes the person gave a heart, unless they hid them.
export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  return <ProfileSectionPage id={id} section="favorites" page={parsePage(await searchParams)} />;
}
