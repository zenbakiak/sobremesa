"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Recipe } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";

function Review() {
  const [queue, setQueue] = useState<Recipe[] | null>(null);

  const load = () => pb().collection("recipes")
    .getFullList<Recipe>({ filter: 'status = "in_review"', sort: "updated", expand: "author" }).then(setQueue);
  useEffect(() => { load(); }, []);
  useLive([{ collection: "recipes" }], load);

  async function decide(r: Recipe, publish: boolean) {
    const review_note = publish ? "" : prompt(t("review.notePrompt"));
    if (review_note === null) return;
    await pb().collection("recipes").update(r.id, { status: publish ? "published" : "draft", review_note });
    setQueue((q) => q?.filter((x) => x.id !== r.id) ?? null);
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
            <button onClick={() => decide(r, true)}>{t("review.publish")}</button>{" "}
            <button className="secondary" onClick={() => decide(r, false)}>{t("review.return")}</button>
          </span>
        </div>
      ))}
    </>
  );
}

export default function Page() {
  return <RequireUser role="editor">{() => <Review />}</RequireUser>;
}
