import Image, { type StaticImageData } from "next/image";
import { cn } from "@/lib/utils";

/** A photo of /nosotrxs that opens the viewer: rounded, filling its frame (object-cover). It names itself by its
 *  image's alt. `onOpen` gets the button, for the viewer to hand focus back to it. */
export function PhotoButton({
  photo,
  sizes,
  className,
  onOpen,
}: {
  photo: { src: StaticImageData; alt: string };
  sizes: string;
  className?: string;
  onOpen: (button: HTMLButtonElement) => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={(e) => onOpen(e.currentTarget)}
      className={cn("relative block cursor-zoom-in overflow-hidden rounded-2xl bg-hueso", className)}
    >
      <Image src={photo.src} alt={photo.alt} fill sizes={sizes} placeholder="blur" className="object-cover" />
    </button>
  );
}
