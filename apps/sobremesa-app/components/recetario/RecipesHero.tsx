import { Fragment } from "react";
import Image from "next/image";
import { t } from "@/lib/i18n";

/** "Nuestras Recetas" with a large first letter in each word over the salmon band, and the drawing of fruit and a
 *  molcajete under it (docs/diseno/contexto/recetas-2/). The page's only h1. */
export function RecipesHero() {
  const words = t("recipes.heading").split(" ");
  return (
    <header className="flex flex-col items-center gap-8 bg-recetario-cabecera px-5 pt-14 pb-3 md:gap-11 md:pt-36">
      <h1 className="text-center font-serif text-4xl leading-none text-recetario-titulo md:text-7xl">
        {words.map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="text-7xl font-semibold md:text-9xl">{word[0]}</span>
            {word.slice(1)}
          </Fragment>
        ))}
      </h1>
      <Image
        src="/recetas-ornamento.png"
        width={612}
        height={150}
        alt=""
        priority
        className="h-auto w-full max-w-161"
      />
    </header>
  );
}
