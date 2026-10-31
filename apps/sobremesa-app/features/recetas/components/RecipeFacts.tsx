import type { Recipe } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { recipeFacts } from "../format";

/** Times, servings, yield and difficulty: a row of label/value pairs, only those the recipe has. */
export function RecipeFacts({ recipe }: { recipe: Recipe }) {
  const facts = recipeFacts(recipe);
  if (facts.length === 0) return null;
  return (
    <dl
      aria-label={t("recipe.facts")}
      className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border py-5 sm:grid-cols-3"
    >
      {facts.map((f) => (
        <div key={f.label} className="flex flex-col">
          <dt className="text-base text-muted-foreground">{f.label}</dt>
          <dd className="font-titulo text-xl font-semibold">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
