import Image from "next/image";
import type { Ref } from "react";
import { t } from "@/lib/i18n";

/** Back of the recipe postcard (PostalAnimada2.png): aged paper, the stamp, "Tarjeta Postal / Carte Postale" under a
 *  postmark and the memory handwritten in blue ink, scrolling inside the card when it doesn't fit (focusable, so a
 *  keyboard can scroll it too). The whole back is the button that turns the card over again, except the memory. */
export function PostcardBack({
  memory,
  flipped,
  onFlip,
  buttonRef,
}: {
  memory: string;
  flipped: boolean;
  onFlip: () => void;
  buttonRef: Ref<HTMLButtonElement>;
}) {
  return (
    // The three images are already small webp files (public/postal/): served as they are, not through the optimizer,
    // and eager (a lazy one waits for a face that is turned away), over a paper color in case they are late.
    <div className="postal-cara postal-reverso bg-crema" inert={!flipped}>
      <Image src="/postal/fondo.webp" alt="" fill unoptimized loading="eager" className="object-cover" />
      <button
        ref={buttonRef}
        type="button"
        aria-pressed
        aria-label={t("postcard.flip")}
        onClick={onFlip}
        className="absolute inset-0 cursor-pointer focus-visible:-outline-offset-4"
      />
      <Image
        src="/postal/timbre.webp"
        alt=""
        width={240}
        height={378}
        unoptimized
        loading="eager"
        className="postal-timbre pointer-events-none absolute h-auto"
      />
      <div className="postal-encabezado pointer-events-none absolute inset-x-0 flex flex-col items-center gap-1">
        <p className="postal-encabezado-es font-cuenta font-bold text-postal-imprenta">
          {t("postcard.heading")}
        </p>
        <p lang="fr" className="postal-encabezado-fr font-receta font-semibold text-tinta">
          {t("postcard.headingFr")}
        </p>
      </div>
      <Image
        src="/postal/sello.webp"
        alt=""
        width={400}
        height={400}
        unoptimized
        loading="eager"
        className="postal-sello pointer-events-none absolute h-auto opacity-60"
      />
      <div
        role="region"
        aria-label={t("postcard.memory")}
        // A scrollable region has to take focus to scroll by keyboard (WCAG 2.1.1, axe scrollable-region-focusable);
        // while the front shows, `inert` above keeps it out of the tab order.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="postal-memoria absolute inset-x-0 bottom-0 overflow-y-auto [text-align:justify] font-postal whitespace-pre-line text-postal-tinta focus-visible:-outline-offset-4"
      >
        “{memory.trim()}”
      </div>
    </div>
  );
}
