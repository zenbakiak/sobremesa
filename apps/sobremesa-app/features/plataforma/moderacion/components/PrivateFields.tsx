import type { Recipe } from "@sobremesa/shared";
import { Markdown } from "@/components/Markdown";
import { t } from "@/lib/i18n";

type Private = Pick<Recipe, "shared_by" | "own_recipe" | "memory">;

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

/** What the editor has to see beyond the preview: who shared the recipe (the public page
 *  only adds a non-blank `shared_by` after the author's name; here the editor also sees `own_recipe`) and the memory
 *  (Markdown, as the stepper previews it; public since PRD-10 but only on the back of the postcard). The story and
 *  its photos are public since PRD-18: the preview above shows them. */
export function PrivateFields({ recipe }: { recipe: Private }) {
  return (
    <section aria-labelledby="moderacion-privado" className="contenedor flex flex-col gap-6 py-12">
      <h2 id="moderacion-privado" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("moderation.private")}
      </h2>
      <dl className="flex max-w-3xl flex-col gap-5">
        <Text label={t("moderation.sharedBy")}>
          {recipe.own_recipe ? t("moderation.ownRecipe") : recipe.shared_by}
        </Text>
        <Text label={t("moderation.memory")} markdown>
          {recipe.memory}
        </Text>
      </dl>
    </section>
  );
}
