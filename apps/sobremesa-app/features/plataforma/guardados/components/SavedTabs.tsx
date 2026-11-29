import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SAVED_TABS, SAVED_TYPES, savedHref, type SavedState } from "../params";

/** Guardados | Corazones, then Recetas | Recuerdos within the tab: links with `aria-current`, so each has its URL. */
export function SavedTabs({ state }: { state: SavedState }) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={t("saved.tabs")}>
        <ul className="flex flex-wrap gap-2">
          {SAVED_TABS.map((tab) => (
            <li key={tab}>
              <Link
                href={savedHref({ tab, type: state.type })}
                aria-current={tab === state.tab ? "page" : undefined}
                className={buttonVariants({
                  variant: tab === state.tab ? "default" : "outline",
                  size: "lg",
                  className: "text-lg",
                })}
              >
                {t(`saved.tab.${tab}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label={t("saved.types")}>
        <ul className="flex flex-wrap gap-4 text-lg">
          {SAVED_TYPES.map((type) => (
            <li key={type}>
              <Link
                href={savedHref({ tab: state.tab, type })}
                aria-current={type === state.type ? "page" : undefined}
                className={cn(
                  "underline-offset-6",
                  type === state.type ? "font-semibold underline" : "hover:underline",
                )}
              >
                {t(`saved.type.${type}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
