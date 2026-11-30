"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FavoritesPage } from "@sobremesa/shared";
import { t, tAround } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { useSession } from "@/lib/session";
import { favoritesQuery } from "../favorites";
import { ProfileRecipes } from "./ProfileRecipes";

/** The recipes the person gave a heart. The server's read (anonymous) shows first; the browser reads again with the
 *  session, so the owner sees theirs even when hidden, with a notice of where to show them; anyone else is told
 *  they are private. `hidden`: the person turned "Mostrar mis favoritos en mi perfil" off. */
export function ProfileFavorites({
  id,
  name,
  page,
  hidden,
  initial,
}: {
  id: string;
  name: string;
  page: number;
  hidden: boolean;
  initial: FavoritesPage;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const known = session !== undefined;
  const viewer = session?.id ?? "";
  const owner = known && viewer === id;
  const query = useQuery({
    ...favoritesQuery(id, page, viewer),
    enabled: known,
    // The server read is what anyone but the owner gets: shown while the browser reads again.
    placeholderData: owner ? undefined : initial,
  });
  useLive([{ collection: "recipes" }], () =>
    queryClient.invalidateQueries({ queryKey: ["profiles", id, "favorites"] }),
  );

  // Until the session is read, the owner of hidden favorites can't be told apart: nothing rather than "privados".
  const data = known ? query.data : initial.private ? undefined : initial;
  if (query.isError && !query.data)
    return (
      <p role="alert" className="text-lg">
        {t("perfil.loadError")}
      </p>
    );
  if (!data) return null;
  if (data.private) return <p className="text-xl text-cafe italic">{t("perfil.private", { name })}</p>;
  return (
    <>
      {owner && hidden && <OwnerNotice />}
      <ProfileRecipes id={id} section="favorites" list={data} empty={t("perfil.empty.favorites")} />
    </>
  );
}

/** To the owner of hidden favorites: only they see them, and where to show them. */
function OwnerNotice() {
  const [before, after] = tAround("perfil.privateOwner", "link");
  return (
    <p role="note" className="rounded-md border border-border bg-hueso px-4 py-3 text-lg">
      {before}
      <Link href="/cuenta/configuracion" className="text-secondary underline underline-offset-4">
        {t("perfil.privateOwnerLink")}
      </Link>
      {after}
    </p>
  );
}
