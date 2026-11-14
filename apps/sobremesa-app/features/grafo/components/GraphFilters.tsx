"use client";

import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { LegendItem } from "../graph";

/** The legend: a pill per taxonomy, "Parecidas" and "Álbumes" (as KindFilters), each a toggle with `aria-pressed`. */
export function GraphFilters({
  items,
  on,
  onToggle,
}: {
  items: LegendItem[];
  on: ReadonlySet<string>;
  onToggle: (key: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={t("graph.filters")}
      className="-mx-5 overflow-x-auto px-5 py-1 sm:mx-0 sm:px-0"
    >
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {items.map((item) => {
          const pressed = on.has(item.key);
          return (
            <li key={item.key}>
              <button
                type="button"
                aria-pressed={pressed}
                onClick={() => onToggle(item.key)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-1 text-base",
                  pressed
                    ? "border-cobalto bg-cobalto text-crema"
                    : "border-cafe/35 text-tinta hover:text-cobalto",
                )}
              >
                {item.line ? (
                  <span aria-hidden className="w-4 border-t-2 border-dashed border-cielo" />
                ) : (
                  <span
                    aria-hidden
                    className={cn("size-3 rounded-full border border-crema", item.swatch?.bg)}
                  />
                )}
                {item.label}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
