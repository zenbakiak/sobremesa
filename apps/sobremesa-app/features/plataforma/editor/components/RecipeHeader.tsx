import { Fragment } from "react";
import Image from "next/image";
import { t } from "@/lib/i18n";

/**
 * Header of the recipe form (CrearReceta.png, PRD-15): edge to edge under the cenefa, the faded tiles
 * (scripts/receta-cabecera.ts), "Nueva Receta" or "Editar Receta" with a large first letter in each word, the recipe's
 * title under it when it has one, and the utensils drawing resting on the bottom edge. The page's only h1.
 */
export function RecipeHeader({ editing, title }: { editing: boolean; title?: string }) {
  const words = t(editing ? "recipeForm.editTitle" : "recipeForm.newTitle").split(" ");
  return (
    <div className="flex flex-col items-center gap-6 bg-formulario-cabecera bg-[url(/receta-mosaicos.webp)] bg-size-[60rem_auto] bg-top px-5 pt-14 text-center md:bg-size-[90rem_auto] md:pt-40">
      <div className="flex flex-col items-center gap-3">
        <h1 className="font-serif text-4xl leading-none text-formulario-titulo md:text-7xl">
          {words.map((word, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span className="text-7xl font-medium md:text-9xl">{word[0]}</span>
              {word.slice(1)}
            </Fragment>
          ))}
        </h1>
        {title && <p className="font-serif text-xl text-cafe italic md:text-2xl">{title}</p>}
      </div>
      <Image
        src="/receta-utensilios.png"
        width={765}
        height={158}
        alt=""
        className="h-auto w-full max-w-3xl"
      />
    </div>
  );
}
