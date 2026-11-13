import Image from "next/image";
import { Markdown } from "@/components/Markdown";
import { speakH4, speakingSection, SpeakTitle } from "@/features/voz/speak-section";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { cn } from "@/lib/utils";
import type { ReviewMemory } from "../queries";
import { MemoryMedia } from "./MemoryMedia";

/** A memory as the site will show it (there is no public memory page yet, PRD-04): title, who wrote it, the recipe
 *  it is about, cover, text, links and files. The title's ▶ reads title and text; each `####` of the text has its own. */
export function MemoryPreview({ memory: { note, media, audio } }: { memory: ReviewMemory }) {
  const author = note.expand?.author?.name;
  const recipe = note.expand?.recipe?.title;
  return (
    <div className="receta-fondo">
      <div className="mx-auto flex w-full max-w-contenido flex-col gap-10 px-5 pt-12 pb-20 font-receta text-cafe md:px-15">
        <div className={cn("flex flex-col gap-10", speakingSection)}>
          <header className="flex max-w-3xl flex-col gap-4">
            {note.kind && <p className="text-lg">{t(`moderation.kind.${note.kind}`)}</p>}
            <SpeakTitle title={note.title} src={audio.memory}>
              <h1 className="font-titulo text-5xl leading-tight wrap-break-word italic md:text-7xl">
                {note.title}
              </h1>
            </SpeakTitle>
            {note.summary && <p className="text-xl">{note.summary}</p>}
            {author && <p className="text-lg">{t("recipe.by", { name: author })}</p>}
            {recipe && <p className="text-lg">{t("moderation.aboutRecipe", { title: recipe })}</p>}
          </header>
          {note.cover && (
            <div className="relative aspect-3/2 max-w-3xl overflow-hidden rounded-2xl">
              <Image
                src={fileUrl(note, note.cover, "1200x800")}
                alt={t("card.photoAlt", { title: note.title })}
                fill
                sizes="(min-width: 48rem) 48rem, 100vw"
                className="object-cover"
              />
            </div>
          )}
          {note.body && (
            <div className="max-w-3xl">
              <Markdown h4Sections={speakH4(audio, "body")}>{note.body}</Markdown>
            </div>
          )}
        </div>
        {!!note.embeds?.length && (
          <section aria-labelledby="memoria-enlaces" className="flex flex-col gap-4">
            <h2 id="memoria-enlaces" className="font-titulo text-3xl font-bold italic">
              {t("moderation.embeds")}
            </h2>
            <ul className="flex flex-col gap-2">
              {note.embeds.map((embed) => (
                <li key={embed.url}>
                  <a
                    href={embed.url}
                    className="text-lg break-all text-secondary underline underline-offset-4"
                  >
                    {embed.url}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <MemoryMedia media={media} />
      </div>
    </div>
  );
}
