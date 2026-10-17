import Link from "next/link";
import type { Note } from "@sobremesa/shared";
import { fileUrl } from "@/lib/pb";
import { noteTarget } from "@/lib/stats";
import { t } from "@/lib/i18n";
import { Count } from "./Stats";

export default function NoteCard({ note }: { note: Note }) {
  return (
    <Link href={`/notas/${note.slug}`} className="card">
      {note.cover ? <img src={fileUrl(note, note.cover, "600x400")} alt="" loading="lazy" /> : <div className="placeholder" />}
      <div className="card-body">
        {note.kind && <span className="badge">{t(`note.${note.kind}`)}</span>}
        <h3>{note.title}</h3>
        {note.summary && <p>{note.summary}</p>}
        <Count target={noteTarget(note)} />
      </div>
    </Link>
  );
}
