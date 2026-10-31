import Image from "next/image";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Photo card of the home carousels (Figma 247:115816, 247:115827): a full-bleed photo, an optional dark veil and a
// band at the foot with title, author and taxonomy terms. The parent sets the size and the radius (className).
// The band keeps Figma's translucent hue but lies on a dark scrim (banda-velo) so its small white text reaches
// WCAG AA on light photos (docs/diseno/contexto/247-115816-carrusel-recetas.md, "Desviaciones").
const hue = cva("absolute inset-0 bg-linear-to-r", {
  variants: {
    tone: {
      ambar: "from-banda-ambar-desde to-banda-ambar-hasta",
      salvia: "from-banda-salvia-desde to-banda-salvia-hasta",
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
    author?: string;
    meta: string[];
    /** Already a full URL (fileUrl); null shows a placeholder. */
    image: string | null;
    /** `sizes` for next/image: how wide the card renders at each breakpoint. */
    sizes: string;
    className?: string;
  };

export function PhotoCard({
  href,
  title,
  author,
  meta,
  image,
  sizes,
  tone,
  veil: v,
  className,
}: PhotoCardProps) {
  return (
    <Link
      href={href}
      // No ancestor clips the card: the focus ring is drawn outside the link (the link clips its own photo).
      className={cn("relative block size-full overflow-hidden text-left text-white", className)}
    >
      {image ? (
        <Image src={image} alt={t("card.photoAlt", { title })} fill sizes={sizes} className="object-cover" />
      ) : (
        <div role="img" aria-label={t("card.noPhoto")} className="absolute inset-0 bg-cafe" />
      )}
      <div className={veil({ veil: v })} />
      <div className="absolute inset-x-0 bottom-0 bg-banda-velo">
        <div className={hue({ tone })} />
        <div className="relative flex flex-col gap-3 p-5 text-shadow-sm">
          <div className="flex flex-col">
            <h3 className="font-titulo text-2xl font-medium italic">{title}</h3>
            {author && <p className="font-titulo text-base font-medium italic">{author}</p>}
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
    </Link>
  );
}
