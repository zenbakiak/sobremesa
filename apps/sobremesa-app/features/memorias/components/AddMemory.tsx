import Link from "next/link";
import { t } from "@/lib/i18n";
import { albumHref } from "../album";
import { AddMemoryLink } from "./AddMemoryLink";

/** "¿Esta receta te evocó algún recuerdo?" (PRD-18): a band over its rosettes, edge to edge, that invites to paste a
 *  memory and, when the recipe already has published ones, opens its album. */
export function AddMemory({ slug, hasMemories }: { slug: string; hasMemories: boolean }) {
  return (
    <section aria-labelledby="receta-recuerdo" className="recuerdo-fondo">
      <div className="mx-auto flex w-full max-w-contenido flex-col items-center gap-5 px-5 py-8 text-center md:py-10">
        <h2 id="receta-recuerdo" className="font-serif text-2xl font-bold text-cafe md:text-3xl">
          {t("addMemory.question")}
        </h2>
        <AddMemoryLink slug={slug} />
        {hasMemories && (
          <Link
            href={albumHref(slug)}
            className="inline-flex min-h-11 items-center font-receta text-lg text-cafe underline underline-offset-4"
          >
            {t("addMemory.album")}
          </Link>
        )}
      </div>
    </section>
  );
}
