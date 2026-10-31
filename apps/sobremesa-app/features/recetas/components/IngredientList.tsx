import type { IngredientLine } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { groupIngredients, lineNote } from "../format";

/** Ingredients by group ("Para la masa", "Para el relleno"), each line as the person wrote it. */
export function IngredientList({ lines }: { lines: IngredientLine[] | null }) {
  const groups = groupIngredients(lines);
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="receta-ingredientes" className="flex flex-col gap-5">
      <h2 id="receta-ingredientes" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("recipe.ingredients")}
      </h2>
      {groups.map((g) => (
        <div key={g.name} className="flex flex-col gap-3">
          {g.name && <h3 className="font-titulo text-xl font-semibold text-cafe italic">{g.name}</h3>}
          <ul className="flex flex-col text-lg leading-7 md:text-xl md:leading-8">
            {g.lines.map((line, i) => {
              const note = lineNote(line);
              return (
                <li key={i} className="border-b border-border py-2.5 last:border-b-0">
                  {line.text}
                  {note && <span className="text-muted-foreground"> ({note})</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
