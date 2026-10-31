"use client";

import { HistoryIcon, SearchIcon, XIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Suggestion } from "../queries";

export type SearchOption = { kind: "recent"; text: string } | { kind: "suggestion"; recipe: Suggestion };

export const optionText = (o: SearchOption) => (o.kind === "recent" ? o.text : o.recipe.title);

/** Listbox of the search combobox (docs/diseno/contexto/346-3792-busqueda.md): recent searches (history icon)
 *  and then recipe suggestions (magnifier). Focus stays in the input; `active` is its aria-activedescendant. Each
 *  recent search has its own delete button next to its option, reachable with Tab. */
export function SearchOptions({
  id,
  options,
  active,
  onChoose,
  onRemove,
}: {
  id: string;
  options: SearchOption[];
  active: number;
  onChoose: (o: SearchOption) => void;
  /** `next` is the delete button after this one (it stays mounted), or null when this was the last one. */
  onRemove: (text: string, next: HTMLButtonElement | null) => void;
}) {
  return (
    <ul id={id} role="listbox" aria-label={t("search.options")} className="flex flex-col">
      {options.map((o, i) => {
        const text = optionText(o);
        const Icon = o.kind === "recent" ? HistoryIcon : SearchIcon;
        return (
          <li
            key={o.kind === "recent" ? `recent:${o.text}` : `suggestion:${o.recipe.id}`}
            role="none"
            className="flex items-center gap-3"
          >
            {/* The keyboard drives the options from the input (arrows + Enter), so they need no key listener. */}
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
            <div
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              // Keep the focus in the input (combobox pattern) when the option is clicked.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChoose(o)}
              className={cn(
                "flex min-w-0 flex-1 cursor-pointer items-center gap-5 rounded-sm py-3.5 font-titulo text-xl text-cafe hover:underline",
                i === active && "bg-muted underline",
              )}
            >
              <Icon className="size-5 shrink-0" strokeWidth={1.5} aria-hidden />
              <span className="sr-only">
                {o.kind === "recent" ? t("search.recentLabel") : t("search.suggestionLabel")}
              </span>{" "}
              <span className="truncate">{text}</span>
            </div>
            {o.kind === "recent" && (
              <button
                type="button"
                onClick={(e) => {
                  const buttons = [...(e.currentTarget.closest("ul")?.querySelectorAll("button") ?? [])];
                  onRemove(o.text, buttons[buttons.indexOf(e.currentTarget) + 1] ?? null);
                }}
                aria-label={t("search.removeRecent", { q: o.text })}
                className="rounded-sm p-2 text-cafe hover:bg-muted"
              >
                <XIcon className="size-5" aria-hidden />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
