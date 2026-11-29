import { MemoryEntry } from "@/components/memory/MemoryEntry";
import { SpeakTitle } from "@/features/voz/speak-section";
import { t } from "@/lib/i18n";
import { toMemoryItem } from "../../memory-item";
import type { ReviewMemory } from "../queries";
import { MemoryDetails } from "./MemoryDetails";

/** A memory as its album will show it (PRD-11 §8): the album's big card (images with their captions, the video or
 *  the audio that plays, the whole text), without ♥ nor Guardar; then what the public doesn't see. The title's ▶
 *  reads the memory aloud once its audio exists (PRD-08; none while in review). */
export function MemoryPreview({ memory: { note, media, audio } }: { memory: ReviewMemory }) {
  const kind = note.kind || "memory";
  return (
    <div className="receta-fondo">
      <div className="mx-auto flex w-full max-w-contenido flex-col gap-10 px-5 pt-12 pb-20 text-cafe md:px-15">
        <header className="flex flex-col gap-2 font-receta">
          <p className="text-lg">{t(`album.kind.${kind}`)}</p>
          <SpeakTitle title={note.title} src={audio.memory}>
            <h1 className="font-titulo text-4xl leading-tight wrap-break-word italic md:text-6xl">
              {note.title || t(`album.kind.${kind}`)}
            </h1>
          </SpeakTitle>
        </header>
        <div className="w-full max-w-180">
          <MemoryEntry item={toMemoryItem(note, media)} large preview />
        </div>
        <MemoryDetails note={note} media={media} />
      </div>
    </div>
  );
}
