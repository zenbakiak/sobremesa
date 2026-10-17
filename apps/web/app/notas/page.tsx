import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { latestNotes } from "@/lib/notes";
import { noteTarget } from "@/lib/stats";
import { siteOpenGraph } from "@/lib/site-meta";
import LiveRefresh from "@/components/LiveRefresh";
import NoteCard from "@/components/NoteCard";
import { StatsScope } from "@/components/Stats";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: t("notes.title"),
  description: t("notes.description"),
  alternates: { canonical: "/notas" },
  openGraph: { ...siteOpenGraph, url: "/notas", title: t("notes.title"), description: t("notes.description") },
};

export default async function NotesPage() {
  const notes = await latestNotes();
  return (
    <>
      <LiveRefresh subs={[{ collection: "notes" }]} />
      <h1>{t("notes.title")}</h1>
      <p className="muted">{t("notes.description")}</p>
      {notes.length === 0 && <p>{t("notes.empty")}</p>}
      <StatsScope targets={notes.map(noteTarget)} impression>
        <div className="grid">{notes.map((n) => <NoteCard key={n.id} note={n} />)}</div>
      </StatsScope>
    </>
  );
}
