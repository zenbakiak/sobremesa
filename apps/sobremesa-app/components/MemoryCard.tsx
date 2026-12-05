import type { Note, Term, User } from "@sobremesa/shared";
import { authorLink } from "@/lib/authors";
import { label } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { plainText, truncate } from "@/lib/seo";
import { visibleTerms } from "@/lib/taxonomy";
import { PhotoCard } from "./PhotoCard";

/** A memory (note) as the cards show it: author and classification terms expanded. */
export type MemoryCardData = Note & { expand?: { author?: User; terms?: Term[] } };

/** Memory card of "El origen del sazón" (Figma 247:115827): 571 × 375, sage band, 20 % veil. */
export function MemoryCard({ memory }: { memory: MemoryCardData }) {
  return (
    <PhotoCard
      href={`/memorias/${memory.slug}`}
      title={memory.title}
      author={authorLink(memory.author, memory.expand?.author)}
      meta={visibleTerms(memory.expand?.terms).map((term) => label(term.name))}
      image={memory.cover ? fileUrl(memory, memory.cover, "1200x800") : null}
      excerpt={truncate(plainText(memory.summary || memory.body || ""), 180)}
      sizes="(min-width: 48rem) 571px, 85vw"
      veil="light"
      className="rounded-2xl"
    />
  );
}
