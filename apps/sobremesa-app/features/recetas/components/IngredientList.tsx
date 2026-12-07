"use client";

import { groupIngredients, type IngredientLine, lineNote } from "@sobremesa/shared";
import { UtensilsIcon } from "lucide-react";
import { useId } from "react";
import type { SectionAudio } from "@/features/voz/audio";
import { speakingSection, SpeakTitle } from "@/features/voz/speak-section";
import { t, tn } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useCheckedLines } from "../useCheckedLines";

type Props = {
  recipeId: string;
  lines: IngredientLine[] | null;
  servings?: number;
  yield?: string;
  /** MP3 of `ingredients` and of each `ingredients:<group>`; a ▶ only where there is one. */
  audio?: SectionAudio;
};

/** Ingredients by group ("Para la masa", "Para el relleno"), each line as the person wrote it between rules, with a
 *  box to tick what is already at hand (remembered in this browser), under how many people the recipe serves and
 *  what it yields. */
export function IngredientList({ recipeId, lines, servings = 0, yield: yields = "", audio = {} }: Props) {
  const [checked, setChecked] = useCheckedLines(recipeId);
  const uid = useId();
  const groups = groupIngredients(lines);
  if (groups.length === 0) return null;
  const people = servings > 0 ? tn("recipe.people", servings) : "";
  const yieldText = yields ? t("recipe.yield", { yield: yields }) : "";
  return (
    // On paper each group's list goes in two columns; Chrome drops the last lines of one that crosses a page when its
    // parents are flex, so there they are plain blocks.
    <section
      aria-labelledby="receta-ingredientes"
      className={cn("flex flex-col gap-8 print:block print:space-y-3", speakingSection)}
    >
      <div className="flex flex-col">
        <SpeakTitle title={t("recipe.ingredients")} src={audio.ingredients} className="pb-2">
          <h2
            id="receta-ingredientes"
            className="text-3xl font-semibold text-receta-acento italic md:text-4xl"
          >
            {t("recipe.ingredients")}
          </h2>
        </SpeakTitle>
        {people && (
          <p className="flex items-center gap-2 border-t border-receta-linea py-3 text-xl font-semibold print:py-1">
            <UtensilsIcon aria-hidden className="size-6" />
            {people}
          </p>
        )}
        {yieldText && (
          <p className="border-t border-receta-linea py-3 text-xl font-semibold print:py-1">{yieldText}</p>
        )}
      </div>
      {groups.map((g, gi) => (
        <div key={g.name} className={cn("flex flex-col gap-2 print:block print:space-y-1", speakingSection)}>
          {g.name && (
            <SpeakTitle title={g.name} src={audio[`ingredients:${g.name}`]}>
              <h3 className="text-2xl text-receta-acento italic md:text-3xl">{g.name}</h3>
            </SpeakTitle>
          )}
          <ul className="flex flex-col border-t border-receta-linea text-xl leading-7 print:block print:columns-2 print:gap-x-8">
            {g.lines.map((line, i) => {
              const id = `${gi}.${i}`;
              const note = lineNote(line);
              return (
                <li key={id} className="border-b border-receta-linea has-checked:line-through">
                  <label
                    htmlFor={`${uid}-${id}`}
                    className="flex cursor-pointer items-center justify-between gap-4 py-3 pl-2.5 md:pl-5 lg:pr-6 print:py-1 print:pl-0"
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
                      className="size-5 shrink-0 cursor-pointer accent-cafe print:hidden"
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
