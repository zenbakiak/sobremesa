import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { label, t } from "@/lib/i18n";
import { termRef } from "@/lib/taxonomy";
import { recipesHref } from "../filters";
import type { Term } from "@sobremesa/shared";

/** The recipe's classifications, each a link to the recipes that share it. */
export function RecipeTerms({ terms }: { terms: Term[] | undefined }) {
  const linked = (terms ?? []).flatMap((term) => {
    const ref = termRef(term, term.expand?.taxonomy?.key);
    return ref ? [{ id: term.id, ref, name: label(term.name) }] : [];
  });
  if (linked.length === 0) return null;
  return (
    <ul aria-label={t("recipe.terms")} className="flex flex-wrap gap-2">
      {linked.map((term) => (
        <li key={term.id}>
          <Badge asChild variant="outline" className="px-3 py-1 text-base font-normal">
            <Link href={recipesHref({ refs: [term.ref] })}>{term.name}</Link>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
