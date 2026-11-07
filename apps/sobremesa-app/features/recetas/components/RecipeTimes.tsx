import type { Recipe } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { recipeTimes } from "../format";

/** Preparation, cooking and total time, one per line ("Preparación 45 min"); nothing when the recipe has none. */
export function RecipeTimes({ recipe }: { recipe: Recipe }) {
  const times = recipeTimes(recipe);
  if (times.length === 0) return null;
  return (
    <dl aria-label={t("recipe.times")} className="flex flex-col gap-3 text-xl font-semibold">
      {times.map((time) => (
        <div key={time.label} className="flex gap-1.5">
          <dt>{time.label}</dt>
          <dd>{time.value}</dd>
        </div>
      ))}
    </dl>
  );
}
