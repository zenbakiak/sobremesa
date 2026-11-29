"use client";

import { RotateCwIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { t } from "@/lib/i18n";
import { PostcardBack } from "./PostcardBack";

type Card = {
  /** The recipe's title, written on the front. */
  title: string;
  /** URL of the cover. */
  cover: string;
  /** "Municipio, Estado" (or less), written on the front; nothing when empty. */
  region: string;
  /** What the person who shared the recipe remembers: the back. Without it the card doesn't turn over. */
  memory: string;
};

/** The recipe postcard (PRD-10, PostalAnimada.png): `children` (the hero's cover) is the button that opens it in a
 *  dialog over a dark veil. The front is the cover with the title and the region handwritten; with a memory, clicking
 *  the card turns it over (a 3D flip, a fade with reduced motion) to the memory on the back. */
export function RecipePostcard({
  className,
  children,
  ...card
}: Card & { className?: string; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger aria-label={t("postcard.open", { title: card.title })} className={className}>
        {children}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-postal-velo"
        aria-describedby={undefined}
        className="w-auto max-w-none gap-0 rounded-none border-0 bg-transparent p-0 shadow-none sm:max-w-none"
      >
        <DialogTitle className="sr-only">{t("postcard.title", { title: card.title })}</DialogTitle>
        <Postcard {...card} />
        <DialogClose className="absolute -top-12 right-0 cursor-pointer rounded-full p-2 text-papel focus-visible:outline-papel">
          <XIcon aria-hidden className="size-6" />
          <span className="sr-only">{t("ui.close")}</span>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

/** The card itself; it opens on its front every time (its state goes with the dialog's content). Each face has its
 *  own flip button and the hidden one is `inert`, so focus moves to the button of the face that shows. */
function Postcard({ title, cover, region, memory }: Card) {
  const [flipped, setFlipped] = useState(false);
  const turned = useRef(false);
  const front = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const canFlip = memory.trim() !== "";
  const flip = () => {
    turned.current = true;
    setFlipped((f) => !f);
  };
  useEffect(() => {
    if (turned.current) (flipped ? back : front).current?.focus();
  }, [flipped]);

  return (
    <div className="postal">
      <div className="postal-giro" data-volteada={flipped}>
        <div className="postal-cara postal-frente font-postal text-crema" inert={flipped}>
          <Image
            src={cover}
            alt={t("card.photoAlt", { title })}
            fill
            sizes="(min-width: 72rem) 1128px, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-postal-sombra" />
          {canFlip && (
            <button
              ref={front}
              type="button"
              aria-pressed={false}
              aria-label={t("postcard.flip")}
              onClick={flip}
              className="absolute inset-0 cursor-pointer focus-visible:-outline-offset-4 focus-visible:outline-crema"
            />
          )}
          <p className="postal-titulo pointer-events-none absolute">{title}</p>
          {region && <p className="postal-region pointer-events-none absolute">{region}</p>}
          {canFlip && <RotateCwIcon aria-hidden className="postal-voltear pointer-events-none absolute" />}
        </div>
        {canFlip && <PostcardBack memory={memory} flipped={flipped} onFlip={flip} buttonRef={back} />}
      </div>
    </div>
  );
}
