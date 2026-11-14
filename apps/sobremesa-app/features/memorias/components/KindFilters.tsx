import Link from "next/link";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { filterHref, KIND_FILTERS, type KindFilter } from "../album";

/** Todo, Memorias, Poemas…: links that put the kind in the address (?tipo=), the active one with `aria-current`.
 *  On phones a row that scrolls sideways. */
export function KindFilters({ base, active }: { base: string; active: KindFilter }) {
  return (
    <nav aria-label={t("album.filters")} className="-mx-5 overflow-x-auto px-5 py-1 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {KIND_FILTERS.map(([name]) => (
          <li key={name}>
            <Link
              href={filterHref(base, name)}
              scroll={false}
              aria-current={name === active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-4 py-1 text-base",
                name === active
                  ? "border-cobalto bg-cobalto text-crema hover:text-crema"
                  : "border-cafe/35 text-tinta hover:text-cobalto",
              )}
            >
              {t(`album.filter.${name}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
