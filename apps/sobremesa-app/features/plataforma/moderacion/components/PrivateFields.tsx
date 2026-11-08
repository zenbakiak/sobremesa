import Image from "next/image";
import type { Recipe } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";

type Private = Pick<
  Recipe,
  | "id"
  | "collectionId"
  | "title"
  | "manuscript_photo"
  | "family_photo"
  | "shared_by"
  | "own_recipe"
  | "sharer_story"
  | "memory"
>;

function Photo({ recipe, file, label }: { recipe: Private; file: string; label: string }) {
  return (
    <figure className="flex flex-col gap-2">
      <a
        href={fileUrl(recipe, file)}
        className="relative block aspect-3/2 overflow-hidden rounded-xl bg-muted"
      >
        <Image
          src={fileUrl(recipe, file, "600x400")}
          alt={t("moderation.photoAlt", { label, title: recipe.title })}
          fill
          sizes="(min-width: 48rem) 33vw, 100vw"
          className="object-contain"
        />
      </a>
      <figcaption className="text-base text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

function Text({ label, children }: { label: string; children: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="font-semibold">{label}</dt>
      <dd className="text-lg whitespace-pre-line">{children || t("moderation.empty")}</dd>
    </div>
  );
}

/** What the public page doesn't show and the editor has to see: who shared the recipe, their story, the memory,
 *  the manuscript and the family photo. */
export function PrivateFields({ recipe }: { recipe: Private }) {
  return (
    <section
      aria-labelledby="moderacion-privado"
      className="mx-auto flex w-full max-w-contenido flex-col gap-6 px-5 py-12 md:px-15"
    >
      <h2 id="moderacion-privado" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("moderation.private")}
      </h2>
      <dl className="flex max-w-3xl flex-col gap-5">
        <Text label={t("moderation.sharedBy")}>
          {recipe.own_recipe ? t("moderation.ownRecipe") : recipe.shared_by}
        </Text>
        <Text label={t("moderation.sharerStory")}>{recipe.sharer_story}</Text>
        <Text label={t("moderation.memory")}>{recipe.memory}</Text>
      </dl>
      {(recipe.manuscript_photo || recipe.family_photo) && (
        <div className="grid gap-6 md:grid-cols-3">
          {recipe.manuscript_photo && (
            <Photo recipe={recipe} file={recipe.manuscript_photo} label={t("moderation.manuscript")} />
          )}
          {recipe.family_photo && (
            <Photo recipe={recipe} file={recipe.family_photo} label={t("moderation.familyPhoto")} />
          )}
        </div>
      )}
    </section>
  );
}
