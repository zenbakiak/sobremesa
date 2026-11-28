import Link from "next/link";
import type { Media } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { profileHref } from "@/lib/site-config";
import type { ReviewNote } from "../queries";

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="font-semibold">{label}</dt>
      <dd className="text-lg wrap-break-word whitespace-pre-line">{children || t("moderation.empty")}</dd>
    </div>
  );
}

/** What the editor has to see beyond the card: who sent it (the card shows the signature), the recipe, the links
 *  as they were pasted and each file with its description for those who can't see it (`alt`, never on screen). */
export function MemoryDetails({ note, media }: { note: ReviewNote; media: Media[] }) {
  const recipe = note.expand?.recipe;
  return (
    <section aria-labelledby="memoria-privado" className="flex max-w-3xl flex-col gap-6 font-receta">
      <h2 id="memoria-privado" className="font-titulo text-3xl font-bold italic">
        {t("moderation.memoryPrivate")}
      </h2>
      <dl className="flex flex-col gap-5">
        <Item label={t("moderation.author")}>
          {note.expand?.author?.name && (
            <Link href={profileHref(note.author)} className="text-secondary underline underline-offset-4">
              {note.expand.author.name}
            </Link>
          )}
        </Item>
        <Item label={t("moderation.signature")}>{note.signature}</Item>
        <Item label={t("moderation.recipe")}>
          {recipe && (
            <Link href={`/recetas/${recipe.slug}`} className="text-secondary underline underline-offset-4">
              {recipe.title}
            </Link>
          )}
        </Item>
        {!!note.embeds?.length && (
          <Item label={t("moderation.embeds")}>
            {note.embeds.map((embed) => (
              <a
                key={embed.url}
                href={embed.url}
                className="block break-all text-secondary underline underline-offset-4"
              >
                {embed.url}
              </a>
            ))}
          </Item>
        )}
      </dl>
      {media.length > 0 && (
        <>
          <h3 className="font-titulo text-2xl font-bold italic">{t("moderation.media")}</h3>
          <ol className="flex flex-col gap-4">
            {media.map((m, i) => (
              <li key={m.id} className="flex flex-col gap-1">
                <a href={fileUrl(m, m.file)} className="text-lg text-secondary underline underline-offset-4">
                  {t("moderation.openFile", { name: m.title || t("moderation.file", { n: i + 1 }) })}
                </a>
                <p>
                  <span className="font-semibold">{t("moderation.alt")}</span>{" "}
                  {m.alt || t("moderation.empty")}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
