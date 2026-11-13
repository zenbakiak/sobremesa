import type { Media } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";

const extension = (file: string) => file.split(".").at(-1)?.toLowerCase() ?? "";
const IMAGE = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

/** One file of a memory, with its title and description: photos in place; audio, video and PDF open in the
 *  browser's own player (the files have no captions to attach to an inline player). */
function Item({ media }: { media: Media }) {
  const url = fileUrl(media, media.file);
  const ext = extension(media.file);
  const name = media.title || media.file;
  return (
    <li className="flex flex-col gap-2">
      {IMAGE.has(ext) ? (
        // eslint-disable-next-line @next/next/no-img-element -- any size and format (gif) of a file under review
        <img src={url} alt={name} className="max-h-96 w-auto self-start rounded-xl" />
      ) : (
        <a href={url} className="text-lg text-secondary underline underline-offset-4">
          {t("moderation.openFile", { name })}
        </a>
      )}
      {media.title && <p className="font-semibold">{media.title}</p>}
      {media.description && <p className="whitespace-pre-line">{media.description}</p>}
    </li>
  );
}

/** The photos, audios, videos and PDFs of a memory. */
export function MemoryMedia({ media }: { media: Media[] }) {
  if (media.length === 0) return null;
  return (
    <section aria-labelledby="memoria-archivos" className="flex flex-col gap-5">
      <h2 id="memoria-archivos" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("moderation.media")}
      </h2>
      <ul className="flex flex-col gap-8">
        {media.map((m) => (
          <Item key={m.id} media={m} />
        ))}
      </ul>
    </section>
  );
}
