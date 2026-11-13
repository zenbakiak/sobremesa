import Image from "next/image";
import type { Recipe } from "@sobremesa/shared";
import { Markdown } from "@/components/Markdown";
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

function Text({ label, children, markdown }: { label: string; children: string; markdown?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="font-semibold">{label}</dt>
      {markdown && children ? (
        <dd>
          <Markdown>{children}</Markdown>
        </dd>
      ) : (
        <dd className="text-lg whitespace-pre-line">{children || t("moderation.empty")}</dd>
      )}
    </div>
  );
}

/** What the editor has to see beyond the recipe itself: who shared it, their story and the memory (Markdown, as the
 *  stepper previews them), the manuscript and the family photo. All but the memory stay off the public page; the
 *  memory is public since PRD-10 (the back of the recipe postcard). */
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
        <Text label={t("moderation.sharerStory")} markdown>
          {recipe.sharer_story}
        </Text>
        <Text label={t("moderation.memory")} markdown>
          {recipe.memory}
        </Text>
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
