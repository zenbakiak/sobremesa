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
    ? profileMetadata(profile, "recipes", parsePage(await searchParams))
    : profileNotFoundMetadata;
}

// PRD-17: a person's public profile, with "Mis recetas" (their published recipes) as its first section.
export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  return <ProfileSectionPage id={id} section="recipes" page={parsePage(await searchParams)} />;
}
