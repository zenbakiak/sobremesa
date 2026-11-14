"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { albumHref } from "../links";

/** What the card turns into once the memory is in review: the news (focused, so it is read out) and the two ways
 *  on. */
export function SentNotice({ slug, onAnother }: { slug: string; onAnother: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <div role="status" className="flex flex-col items-start gap-5 py-6">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-receta text-3xl font-semibold text-cafe italic md:text-titulo-paso"
      >
        {t("pegarRecuerdo.sentTitle")}
      </h2>
      <p className="max-w-lg font-receta text-xl text-cafe">{t("pegarRecuerdo.sentBody")}</p>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="secondary" className="h-12 px-6 text-base">
          <Link href={albumHref(slug)}>{t("pegarRecuerdo.back")}</Link>
        </Button>
        <Button type="button" variant="outline" className="h-12 px-6 text-base" onClick={onAnother}>
          {t("pegarRecuerdo.another")}
        </Button>
      </div>
    </div>
  );
}
