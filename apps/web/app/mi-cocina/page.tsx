"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Recipe, User } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";

function Kitchen({ user }: { user: User }) {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);

  const load = () => pb().collection("recipes")
    .getFullList<Recipe>({ filter: pb().filter("author = {:id}", { id: user.id }), sort: "-updated" })
    .then(setRecipes);
  useEffect(() => { load(); }, [user.id]);
  useLive([{ collection: "recipes", filter: `author = "${user.id}"` }], load);

  async function create() {
    const r = await pb().collection("recipes").create({ title: t("kitchen.untitled"), author: user.id });
    router.push(`/mi-cocina/editar/${r.id}`);
  }

  return (
    <>
      <div className="row">
        <h1>{t("kitchen.title")}</h1>
        <div style={{ textAlign: "right" }}>
          <button onClick={create}>{t("kitchen.new")}</button>{" "}
          <Link className="button" href="/mi-cocina/importar">{t("nav.import")}</Link>
        </div>
      </div>
      {recipes === null && <p className="muted">{t("common.loading")}</p>}
      {recipes?.length === 0 && <p>{t("kitchen.empty")}</p>}
      {recipes?.map((r) => (
        <div key={r.id} className="list-item">
          <Link href={`/mi-cocina/editar/${r.id}`}>{r.title}</Link>
          <span className="badge">{t(`status.${r.status}`)}</span>
        </div>
      ))}
    </>
  );
}

export default function Page() {
  return <RequireUser>{(user) => <Kitchen user={user} />}</RequireUser>;
}
