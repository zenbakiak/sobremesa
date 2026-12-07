import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { label, t } from "@/lib/i18n";
import { termRef, visibleTerms } from "@/lib/taxonomy";
import { recipesHref } from "../filters";
import type { Term } from "@sobremesa/shared";

/** The recipe's classifications, each a link to the recipes that share it (white pills over the hero panel, spread
 *  across the panel on wide screens). */
export function RecipeTerms({ terms }: { terms: Term[] | undefined }) {
  const linked = visibleTerms(terms).flatMap((term) => {
    const ref = termRef(term, term.expand?.taxonomy?.key);
    return ref ? [{ id: term.id, ref, name: label(term.name) }] : [];
  });
  if (linked.length === 0) return null;
  return (
    <ul
      aria-label={t("recipe.terms")}
      className="flex flex-wrap gap-x-6 gap-y-3 lg:justify-between print:hidden"
    >
      {linked.map((term) => (
        <li key={term.id}>
          <Badge
            asChild
            variant="outline"
            className="border-papel px-3 py-0.5 text-lg font-normal tracking-receta text-papel [a&]:hover:bg-papel [a&]:hover:text-vino"
          >
            <Link href={recipesHref({ term: term.ref })}>{term.name}</Link>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
