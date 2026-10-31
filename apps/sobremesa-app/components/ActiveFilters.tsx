import Link from "next/link";
import { XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n";

/** An active filter: its name and the link to the same list without it. */
export type ActiveFilter = { key: string; name: string; href: string };

/** The filters a list is narrowed by, each a link that removes it. */
export function ActiveFilters({ active }: { active: ActiveFilter[] }) {
  if (active.length === 0) return null;
  return (
    <ul aria-label={t("recipes.active")} className="flex flex-wrap gap-2">
      {active.map((filter) => (
        <li key={filter.key}>
          <Badge asChild variant="secondary" className="gap-2 px-3 py-1 text-base font-normal">
            <Link href={filter.href} aria-label={t("recipes.remove", { name: filter.name })}>
              {filter.name}
              <XIcon aria-hidden />
            </Link>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
