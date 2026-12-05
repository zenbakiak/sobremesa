"use client";

import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, SearchIcon } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { t } from "@/lib/i18n";
import posthog from "posthog-js";
import { searchHref } from "../params";
import { suggestionsQuery } from "../queries";
import { addRecent, browserStore, matchRecent, readRecent, removeRecent } from "../recent";
import { useDebounced } from "@/lib/use-debounced";
import { SearchOptions, type SearchOption } from "./SearchOptions";

/** The header's magnifier and the panel it opens (Figma 346:3792): a combobox with recent searches and recipe
 *  suggestions. Without JavaScript the magnifier is a plain link to /buscar. */
export function SearchPanel() {
  const router = useRouter();
  const listId = useId();
  const trigger = useRef<HTMLAnchorElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(q.trim(), 250);
  const { data: suggestions = [] } = useQuery({ ...suggestionsQuery(debounced), enabled: open });

  const options: SearchOption[] = [
    ...matchRecent(recent, q).map((text) => ({ kind: "recent" as const, text })),
    ...suggestions.map((recipe) => ({ kind: "suggestion" as const, recipe })),
  ];
  const current = options[active];

  function openPanel(e: MouseEvent<HTMLAnchorElement>) {
    // A new tab or window (modifier keys, middle click) still follows the link.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setRecent(readRecent(browserStore()));
    setQ("");
    setActive(-1);
    setOpen(true);
  }

  function search(text: string) {
    posthog.capture("search_submitted");
    addRecent(browserStore(), text);
    setOpen(false);
    router.push(searchHref({ q: text.trim() }));
  }

  function choose(o: SearchOption) {
    if (o.kind === "recent") return search(o.text);
    setOpen(false);
    router.push(`/recetas/${o.recipe.slug}`);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const n = options.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (n === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i < 0 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n));
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      choose(current);
    }
  }

  return (
    <>
      <a
        ref={trigger}
        href="/buscar"
        onClick={openPanel}
        aria-label={t("nav.search")}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="rounded-sm"
      >
        <SearchIcon className="size-8" aria-hidden />
      </a>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="top"
          showCloseButton={false}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            input.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            trigger.current?.focus();
          }}
          className="max-h-dvh gap-8 overflow-y-auto border-0 px-5 pt-10 pb-12 md:px-7.5 md:pt-12.5"
        >
          <SheetTitle className="sr-only">{t("nav.search")}</SheetTitle>
          <form
            role="search"
            action="/buscar"
            onSubmit={(e) => {
              e.preventDefault();
              search(q);
            }}
            className="flex items-center gap-5"
          >
            <SheetClose aria-label={t("search.back")} className="rounded-sm text-cafe">
              <ArrowLeftIcon className="size-6" strokeWidth={1.5} aria-hidden />
            </SheetClose>
            <input
              ref={input}
              name="q"
              type="text"
              role="combobox"
              aria-label={t("nav.search")}
              aria-expanded={options.length > 0}
              aria-controls={options.length > 0 ? listId : undefined}
              aria-autocomplete="list"
              aria-activedescendant={current ? `${listId}-${active}` : undefined}
              autoComplete="off"
              enterKeyHint="search"
              placeholder={t("search.placeholder")}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(-1);
              }}
              onKeyDown={onKeyDown}
              className="min-w-0 flex-1 border-b-2 border-transparent bg-transparent py-1 font-titulo text-2xl font-semibold text-cafe outline-none placeholder:text-cafe focus-visible:border-ring"
            />
          </form>
          {options.length > 0 && (
            <SearchOptions
              id={listId}
              options={options}
              active={active}
              onChoose={choose}
              onRemove={(text, next) => {
                setRecent(removeRecent(browserStore(), text));
                setActive(-1);
                // Keyboard users keep their place: the next delete button, or the search box when none is left.
                (next ?? input.current)?.focus();
              }}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
