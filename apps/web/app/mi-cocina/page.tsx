"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Note, Recipe, User } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";

function Kitchen({ user }: { user: User }) {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);

  const load = () => pb().collection("recipes")
    .getFullList<Recipe>({ filter: pb().filter("author = {:id}", { id: user.id }), sort: "-updated" })
    .then(setRecipes);
  useEffect(() => { load(); }, [user.id]);
  useLive([{ collection: "recipes", filter: `author = "${user.id}"` }], load);
  const loadNotes = () => pb().collection("notes")
    .getFullList<Note>({ filter: pb().filter("author = {:id}", { id: user.id }), sort: "-updated" })
    .then(setNotes);
  useEffect(() => { loadNotes(); }, [user.id]);
  useLive([{ collection: "notes", filter: `author = "${user.id}"` }], loadNotes);

  async function create() {
    const r = await pb().collection("recipes").create({ title: t("kitchen.untitled"), author: user.id });
    router.push(`/mi-cocina/editar/${r.id}`);
  }

  async function createNote() {
    const n = await pb().collection("notes").create({ title: t("kitchen.untitledNote"), author: user.id });
    router.push(`/mi-cocina/notas/${n.id}`);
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

      <div className="row">
        <h2>{t("kitchen.notes")}</h2>
        <div style={{ textAlign: "right" }}><button onClick={createNote}>{t("kitchen.newNote")}</button></div>
      </div>
      {notes?.length === 0 && <p>{t("kitchen.noNotes")}</p>}
      {notes?.map((n) => (
        <div key={n.id} className="list-item">
          <Link href={`/mi-cocina/notas/${n.id}`}>{n.title}</Link>
          <span className="badge">{t(`status.${n.status}`)}</span>
        </div>
      ))}
    </>
  );
}

export default function Page() {
  return <RequireUser>{(user) => <Kitchen user={user} />}</RequireUser>;
}
