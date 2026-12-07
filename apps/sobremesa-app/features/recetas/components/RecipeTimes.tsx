import type { Recipe } from "@sobremesa/shared";
import { ChefHatIcon, CookingPotIcon, TimerIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { recipeTimes, type RecipeTime } from "../format";

const icons: Record<RecipeTime["key"], typeof TimerIcon> = {
  prep: ChefHatIcon,
  cook: CookingPotIcon,
  total: TimerIcon,
};

/** Bar of the hero panel: preparation, cooking and total time in equal cells between white rules, each with its
 *  icon ("Preparación / 45 min"); nothing when the recipe has no times. */
export function RecipeTimes({ recipe }: { recipe: Recipe }) {
  const times = recipeTimes(recipe);
  if (times.length === 0) return null;
  return (
    <dl
      aria-label={t("recipe.times")}
      className="grid auto-cols-fr grid-flow-col divide-x divide-papel border-y border-papel text-lg tracking-receta md:text-xl"
    >
      {times.map((time) => {
        const Icon = icons[time.key];
        return (
          <div
            key={time.key}
            className="relative flex flex-col justify-center px-2 py-3 text-center leading-tight sm:pr-3 sm:pl-11 print:px-2 print:py-1"
          >
            <dt>
              <Icon
                aria-hidden
                strokeWidth={1.5}
                className="mx-auto mb-1 size-6 sm:absolute sm:top-1/2 sm:left-3 sm:mb-0 sm:-translate-y-1/2"
              />
              {time.label}
            </dt>
            <dd>{time.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}
