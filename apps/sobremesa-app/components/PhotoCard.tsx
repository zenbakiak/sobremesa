import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Photo card of the home carousels (Figma 247:115816, 247:115827): a full-bleed photo, an optional dark veil and a
// band at the foot with title, author and taxonomy terms. The parent sets the size and the radius (className).
// The band keeps Figma's translucent hue but lies on a dark scrim (banda-velo) so its small white text reaches
// WCAG AA on light photos (docs/diseno/contexto/247-115816-carrusel-recetas.md, "Desviaciones").
// `receta` paints the hue in the recipe's own color (`--color-receta-panel`, set on the link through `style`, the
// same as the hero panel of its page): a left-to-right fade from the color to half of it, like Figma's gradients.
// It lies on the same scrim; the server already darkened the color until papel on it is >= 3:1 (PRD-10).
// The whole card opens `href` through a link under its picture, which lets the pointer through; only the author's name,
// a second link to their profile (PRD-17), takes it. So no link sits inside another.
const hue = cva("absolute inset-0 bg-linear-to-r", {
  variants: {
    tone: {
      ambar: "from-banda-ambar-desde to-banda-ambar-hasta",
      salvia: "from-banda-salvia-desde to-banda-salvia-hasta",
      receta: "from-receta-panel to-receta-panel/50",
    },
  },
  defaultVariants: { tone: "salvia" },
});

const veil = cva("absolute inset-0", {
  variants: { veil: { none: "hidden", light: "bg-black/20", dark: "bg-black/30" } },
  defaultVariants: { veil: "none" },
});

/** Terms that fit on one line of the band ("Receta familiar · Pollo · Recuerdos · Monterrey" in Figma). */
const MAX_META = 4;

export type PhotoCardProps = VariantProps<typeof hue> &
  VariantProps<typeof veil> & {
    href: string;
    title: string;
    /** Who shared it, linking to their profile; plain text without `href` (a cancelled account, PRD-20). */
    author?: { name: string; href?: string };
    meta: string[];
    /** Already a full URL (fileUrl); null shows a placeholder. */
    image: string | null;
    /** Plain text shown over the placeholder when there is no image (a memory's own words). */
    excerpt?: string;
    /** `sizes` for next/image: how wide the card renders at each breakpoint. */
    sizes: string;
    /** On the link; with tone `receta` it must set `--color-receta-panel`. */
    style?: CSSProperties;
    className?: string;
  };

export function PhotoCard({
  href,
  title,
  author,
  meta,
  image,
  excerpt,
  sizes,
  tone,
  veil: v,
  style,
  className,
}: PhotoCardProps) {
  return (
    // No ancestor clips the card: the focus ring is drawn outside the card (its inner layer clips the photo).
    <div className={cn("relative size-full text-left text-white", className)} style={style}>
      <Link href={href} aria-label={title} className="absolute inset-0 rounded-[inherit]" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        {image ? (
          <Image
            src={image}
            alt={t("card.photoAlt", { title })}
            fill
            sizes={sizes}
            className="object-cover"
          />
        ) : excerpt ? (
          // Without a photo the card shows the memory's words on the recipe panel's patterned veil, not an empty block.
          <div className="receta-panel absolute inset-0 p-5 md:p-8">
            <p className="line-clamp-4 font-titulo text-xl italic md:text-2xl">{excerpt}</p>
          </div>
        ) : (
          <div role="img" aria-label={t("card.noPhoto")} className="receta-panel absolute inset-0" />
        )}
        <div className={veil({ veil: v })} />
        <div className="absolute inset-x-0 bottom-0 bg-banda-velo">
          <div data-slot="hue" className={hue({ tone })} />
          <div className="relative flex flex-col gap-3 p-5 text-shadow-sm">
            <div className="flex flex-col">
              <h3 className="font-titulo text-2xl font-medium italic">{title}</h3>
              {author?.href ? (
                <Link
                  href={author.href}
                  className="pointer-events-auto self-start font-titulo text-base font-medium italic underline-offset-3 hover:underline focus-visible:outline-papel"
                >
                  {author.name}
                </Link>
              ) : (
                author && <p className="font-titulo text-base font-medium italic">{author.name}</p>
              )}
            </div>
            {meta.length > 0 && (
              <ul className="flex flex-wrap items-center gap-1.25 font-titulo text-xs italic">
                {meta.slice(0, MAX_META).map((m, i) => (
                  <li key={i} className="flex items-center gap-1.25">
                    {i > 0 && <span aria-hidden className="size-0.75 rounded-full bg-white" />}
                    {m}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
