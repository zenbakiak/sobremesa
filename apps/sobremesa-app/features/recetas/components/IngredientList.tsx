import type { IngredientLine } from "@sobremesa/shared";
import { UsersIcon } from "lucide-react";
import { t, tn } from "@/lib/i18n";
import { groupIngredients, lineNote } from "../format";

type Props = { lines: IngredientLine[] | null; servings?: number; yield?: string };

/** Ingredients by group ("Para la masa", "Para el relleno"), each line as the person wrote it, under how many people
 *  the recipe serves and what it yields. */
export function IngredientList({ lines, servings = 0, yield: yields = "" }: Props) {
  const groups = groupIngredients(lines);
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="receta-ingredientes" className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h2 id="receta-ingredientes" className="text-4xl font-semibold">
          {t("recipe.ingredients")}
        </h2>
        {servings > 0 && (
          <p className="flex items-center gap-2 text-xl font-semibold">
            <UsersIcon aria-hidden className="size-6 fill-current" />
            {tn("recipe.people", servings)}
          </p>
        )}
        {yields && <p className="text-xl font-semibold">{t("recipe.yield", { yield: yields })}</p>}
      </div>
      {groups.map((g) => (
        <div key={g.name} className="flex flex-col gap-6">
          {g.name && <h3 className="text-3xl font-semibold">{g.name}</h3>}
          <ul className="flex flex-col text-xl leading-7.5">
            {g.lines.map((line, i) => {
              const note = lineNote(line);
              return (
                <li key={i}>
                  {line.text}
                  {note && <span> ({note})</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
