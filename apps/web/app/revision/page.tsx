"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Note, Recipe } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";

function Review() {
  const [queue, setQueue] = useState<Recipe[] | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);

  const load = () => pb().collection("recipes")
    .getFullList<Recipe>({ filter: 'status = "in_review"', sort: "updated", expand: "author" }).then(setQueue);
  const loadNotes = () => pb().collection("notes")
    .getFullList<Note>({ filter: 'status = "in_review"', sort: "updated", expand: "author,recipe" }).then(setNotes);
  useEffect(() => { load(); loadNotes(); }, []);
  useLive([{ collection: "recipes" }], load);
  useLive([{ collection: "notes" }], loadNotes);

  // The server checks the transition (editors and admins only); this just asks for the note.
  async function decide(collection: "recipes" | "notes", id: string, publish: boolean) {
    const review_note = publish ? "" : prompt(t("review.notePrompt"));
    if (review_note === null) return;
    await pb().collection(collection).update(id, { status: publish ? "published" : "draft", review_note });
    if (collection === "recipes") setQueue((q) => q?.filter((x) => x.id !== id) ?? null);
    else setNotes((q) => q?.filter((x) => x.id !== id) ?? null);
  }

  return (
    <>
      <h1>{t("review.title")}</h1>
      {queue?.length === 0 && <p>{t("review.empty")}</p>}
      {queue?.map((r) => (
        <div key={r.id} className="list-item">
          <span>
            <Link href={`/mi-cocina/editar/${r.id}`}>{r.title}</Link>{" "}
            <span className="muted">— {r.expand?.author?.name}</span>
          </span>
          <span>
            <button onClick={() => decide("recipes", r.id, true)}>{t("review.publish")}</button>{" "}
            <button className="secondary" onClick={() => decide("recipes", r.id, false)}>{t("review.return")}</button>
          </span>
        </div>
      ))}

      <h2>{t("review.notesTitle")}</h2>
      {notes?.length === 0 && <p>{t("review.notesEmpty")}</p>}
      {notes?.map((n) => (
        <div key={n.id} className="list-item">
          <span>
            <Link href={`/mi-cocina/notas/${n.id}`}>{n.title}</Link>{" "}
            <span className="muted">— {n.expand?.author?.name}{n.expand?.recipe && ` · ${n.expand.recipe.title}`}</span>
          </span>
          <span>
            <button onClick={() => decide("notes", n.id, true)}>{t("review.publish")}</button>{" "}
            <button className="secondary" onClick={() => decide("notes", n.id, false)}>{t("review.return")}</button>
          </span>
        </div>
      ))}
    </>
  );
}

export default function Page() {
  return <RequireUser role="editor">{() => <Review />}</RequireUser>;
}
