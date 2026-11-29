import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { albumHref } from "../links";
import type { AlbumRecipe } from "../recipe";

/** Frame of "Pegar un recuerdo": "Volver al álbum", the page's one h1 and which album it goes to, then the form.
 *  The site header stays as it is (PRD-11, decision 13), so the mock's back link sits above the title. */
export function PastePage({
  recipe,
  title,
  children,
}: {
  recipe: AlbumRecipe;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-5 pt-12 pb-20 md:px-15">
      <div className="flex flex-col gap-4">
        <Link
          href={albumHref(recipe.slug)}
          className="inline-flex min-h-11 items-center gap-2 self-start text-lg text-cafe underline underline-offset-4"
        >
          <ArrowLeftIcon aria-hidden className="size-4" />
          {t("pegarRecuerdo.back")}
        </Link>
        <div className="flex flex-col gap-2 font-titulo text-cafe italic">
          <h1 className="text-3xl leading-none font-bold md:text-5xl">{title}</h1>
          <p className="text-xl tracking-wide md:text-3xl">
            {t("pegarRecuerdo.subtitle", { recipe: recipe.title })}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}
