"use client";

import type { IngredientLine } from "@sobremesa/shared";
import { UtensilsIcon } from "lucide-react";
import { useId } from "react";
import { t, tn } from "@/lib/i18n";
import { groupIngredients, lineNote } from "../format";
import { useCheckedLines } from "../useCheckedLines";

type Props = { recipeId: string; lines: IngredientLine[] | null; servings?: number; yield?: string };

/** Ingredients by group ("Para la masa", "Para el relleno"), each line as the person wrote it between rules, with a
 *  box to tick what is already at hand (remembered in this browser), under how many people the recipe serves and
 *  what it yields. */
export function IngredientList({ recipeId, lines, servings = 0, yield: yields = "" }: Props) {
  const [checked, setChecked] = useCheckedLines(recipeId);
  const uid = useId();
  const groups = groupIngredients(lines);
  if (groups.length === 0) return null;
  return (
    <section
      aria-labelledby="receta-ingredientes"
      className="flex flex-col gap-8 border-receta-linea pb-12 lg:border-b"
    >
      <div className="flex flex-col">
        <h2
          id="receta-ingredientes"
          className="pb-2 text-3xl font-semibold text-receta-acento italic md:text-4xl"
        >
          {t("recipe.ingredients")}
        </h2>
        {servings > 0 && (
          <p className="flex items-center gap-2 border-t border-receta-linea py-3 text-xl font-semibold">
            <UtensilsIcon aria-hidden className="size-6" />
            {tn("recipe.people", servings)}
          </p>
        )}
        {yields && (
          <p className="border-t border-receta-linea py-3 text-xl font-semibold">
            {t("recipe.yield", { yield: yields })}
          </p>
        )}
      </div>
      {groups.map((g, gi) => (
        <div key={g.name} className="flex flex-col gap-2">
          {g.name && <h3 className="text-2xl text-receta-acento italic md:text-3xl">{g.name}</h3>}
          <ul className="flex flex-col border-t border-receta-linea text-xl leading-7">
            {g.lines.map((line, i) => {
              const id = `${gi}.${i}`;
              const note = lineNote(line);
              return (
                <li key={id} className="border-b border-receta-linea has-checked:line-through">
                  <label
                    htmlFor={`${uid}-${id}`}
                    className="flex cursor-pointer items-center justify-between gap-4 py-3 pl-2.5 md:pl-5 lg:pr-6"
                  >
                    <span>
                      {line.text}
                      {note && <span> ({note})</span>}
                    </span>
                    <input
                      id={`${uid}-${id}`}
                      type="checkbox"
                      checked={checked.has(id)}
                      onChange={(e) => setChecked(id, e.target.checked)}
                      className="size-5 shrink-0 cursor-pointer accent-cafe"
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
